import { useEffect, useRef } from 'react';
import { render as raycastRender, type SpriteRender } from '../engine/raycaster';
import { useGame } from '../engine/state';
import { ENEMIES, enemySpriteUrl } from '../data/enemies';
import { NPCS, npcSpriteUrl } from '../data/npcs';
import { PROPS, propSpriteUrl } from '../data/props';
import { getImage, getMeta, preload } from '../engine/sprites';
import { enemyVisualPos, enemyHoverZ } from '../engine/projection';
import { DEATH_HOLD_MS, VFX_SHAKE_DURATION, VFX_WORLD_FLASH_DURATION } from '../combat/vfx';
import { BIOMES, MAP_BIOMES } from '../world/maps';
import { campfireLight, torchLight, type LightSource } from '../engine/lighting';
import { useSettings } from '../engine/settings';
import { sampleCameraFeel } from '../engine/cameraFeel';
import { DustOverlay } from './DustOverlay';

const LOGICAL_H = 200;
/** Internal render width tracks the window aspect (true widescreen — fills the
 *  screen with no pillarbox / no stretch), clamped so the raycaster cost stays
 *  bounded on ultra-wide displays. */
function computeLogicalW(): number {
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  return Math.max(280, Math.min(560, Math.round(LOGICAL_H * aspect)));
}
const SHAKE_PIXELS = 14;
/** Slight zoom so translate-based camera feel never shows page letterbox. */
const CAMERA_OVERSCAN = 1.04;
const PROMOTE_FADE_MS = 350;
const DEATH_FADE_MS = 500;
/** Crossfade open chest → empty after loot modal closes. */
const CHEST_SPRITE_FADE_MS = 400;

export function Viewport() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const lastPropUrlRef = useRef(new Map<string, string>());
  const propCrossfadeRef = useRef(new Map<string, { fromUrl: string; toUrl: string; t0: number }>());

  useEffect(() => {
    // Preload all biome textures + props + enemy sprites up-front so map
    // transitions don't have a flash of missing-texture.
    const urls: string[] = [];
    for (const biome of Object.values(BIOMES)) {
      urls.push(biome.wall, biome.floor, biome.door);
      if (biome.ceiling) urls.push(biome.ceiling);
      if (biome.wallTorch) urls.push(biome.wallTorch);
      if (biome.wallDecals) {
        for (const url of Object.values(biome.wallDecals)) {
          if (url) urls.push(url);
        }
      }
      if (biome.wallTall) urls.push(biome.wallTall);
      if (biome.sky) urls.push(biome.sky);
      if (biome.wallTopper) urls.push(biome.wallTopper.url);
    }
    for (const def of Object.values(ENEMIES)) {
      for (const path of Object.values(def.spritePaths)) urls.push(path);
      if (def.idle2) urls.push(def.idle2);
    }
    for (const def of Object.values(PROPS)) {
      urls.push(def.spritePath);
      if (def.spritePathOpen) urls.push(def.spritePathOpen);
      if (def.spritePathEmpty) urls.push(def.spritePathEmpty);
      if (def.idle2) urls.push(def.idle2);
    }
    const currentMap = useGame.getState().map;
    if (currentMap) {
      for (const display of currentMap.staticSpriteSpawns) {
        urls.push(display.spritePath);
      }
    }
    preload(urls);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Size the canvas to the window aspect (setting .width resets the 2D
    // context, so imageSmoothingEnabled is reapplied here on every resize).
    const applySize = () => {
      canvas.width = computeLogicalW();
      canvas.height = LOGICAL_H;
      ctx.imageSmoothingEnabled = false;
    };
    applySize();
    window.addEventListener('resize', applySize);

    let raf = 0;
    // During combat, props CLOSE to the party (where an enemy could slide onto
    // their tile) fade out so there's no overlap; NPCs always fade. `combatFade`
    // ramps 0→1 on engage (~380ms, eased) and back on exit (~520ms, eased).
    let combatFade = 0;
    const COMBAT_FADE_OUT_MS = 380;
    const COMBAT_FADE_IN_MS = 520;
    /** Smoothstep — softer starts/ends than a linear alpha ramp. */
    const easedCombatFade = (t: number) => {
      const x = Math.max(0, Math.min(1, t));
      return x * x * (3 - 2 * x);
    };
    let lastPropNow = 0;
    const renderLoop = () => {
      const now = performance.now();
      const fullState = useGame.getState();
      const { map, visual, logical, enemies, combat, props, npcs, hoveredEnemyId, hoveredPropId, hoveredNpcId } = fullState;

      const dt = lastPropNow ? Math.min(64, now - lastPropNow) : 16;
      lastPropNow = now;
      const fadeTarget = combat ? 1 : 0;
      combatFade = fadeTarget > combatFade
        ? Math.min(fadeTarget, combatFade + dt / COMBAT_FADE_OUT_MS)
        : Math.max(fadeTarget, combatFade - dt / COMBAT_FADE_IN_MS);
      const hideBlend = easedCombatFade(combatFade);

      // Combat shake + exploration camera feel (wall bump / hit kick).
      // All gated by settings.shake so reduced-motion players can turn it off.
      let shakeX = 0;
      let shakeY = 0;
      const shakeOn = useSettings.getState().shake;
      const vfx = fullState.combat?.vfx;
      if (shakeOn && vfx) {
        for (const v of vfx) {
          if (v.kind !== 'shake') continue;
          const elapsed = now - v.t0;
          if (elapsed < 0 || elapsed >= VFX_SHAKE_DURATION) continue;
          const t = elapsed / VFX_SHAKE_DURATION;
          const decay = (1 - t) * (1 - t);
          const mag = v.magnitude * SHAKE_PIXELS * decay;
          shakeX += (Math.random() - 0.5) * 2 * mag;
          shakeY += (Math.random() - 0.5) * 2 * mag;
        }
      }
      // Always sample so bump/kick timers advance even if shake is off.
      const feel = sampleCameraFeel(now);
      if (shakeOn) {
        shakeX += feel.x;
        shakeY += feel.y;
      }
      // Always keep a tiny overscan scale (aspect-safe) so translate offsets
      // stay inside overflow:hidden instead of flashing page background.
      canvas.style.transform =
        `translate(${shakeX.toFixed(1)}px, ${shakeY.toFixed(1)}px) scale(${CAMERA_OVERSCAN})`;

      if (map) {
        // Pick the tileset from whichever biome the current map uses.
        // Fallback to 'stone' if a new map id slips in without a registered
        // biome — keeps the raycaster from blowing up on a typo.
        const biomeKey = MAP_BIOMES[fullState.currentMapId] ?? 'stone';
        const tileset = BIOMES[biomeKey] ?? BIOMES.stone;

        const sprites: SpriteRender[] = [];
        for (const e of enemies) {
          if (e.hp <= 0 && e.diedAt != null && now - e.diedAt > DEATH_HOLD_MS) {
            continue;
          }
          // In combat we still draw EVERY living enemy, not just the fight's
          // group: the engaged ones sit in formation, while pack-mates that
          // were too far to be pulled in stay visible where they stand — kept
          // on-screen for scale/epic and world consistency (no popping out).
          const spriteState = e.hp <= 0 ? 'hit' : e.state;
          const def = ENEMIES[e.type];
          const url = enemySpriteUrl(def, spriteState, {
            dead: e.hp <= 0,
            enemyId: e.id,
            now,
          });
          let alpha = 1;
          if (e.hp <= 0 && e.diedAt != null) {
            // Hold hit pose on death, then fade out over the last portion of the hold.
            const elapsed = now - e.diedAt;
            const fadeStart = DEATH_HOLD_MS - DEATH_FADE_MS;
            if (elapsed > fadeStart) {
              alpha = Math.max(0, 1 - (elapsed - fadeStart) / DEATH_FADE_MS);
            }
          } else if (e.promotedAt != null) {
            const elapsed = now - e.promotedAt;
            if (elapsed < PROMOTE_FADE_MS) {
              alpha = Math.max(0, Math.min(1, elapsed / PROMOTE_FADE_MS));
            }
          }
          // Visual position = tile-slide tween + attack lunge (shared with the
          // HP bar & floating numbers so they all move together).
          const vp = enemyVisualPos(e, now);
          const alive = e.hp > 0;
          sprites.push({
            x: vp.x,
            y: vp.y,
            image: getImage(url),
            spriteUrl: url,
            feetFrac: getMeta(url).feetFrac,
            scale: def.spriteScale,
            // Flyer bob — sprite only; CombatHud / floaters stay anchored.
            zOffset: enemyHoverZ(e.id, now, def.hoverAmp, alive),
            alpha,
            highlight: combat != null && alive && e.id === hoveredEnemyId,
            // Living enemies are pickable (alpha-accurate hover/click); the
            // consumer (CombatHud) decides which are targetable.
            pickId: alive ? e.id : undefined,
            pickKind: 'enemy',
          });
        }
        // Passive billboard displays (test-room bestiary / future scenery).
        // They deliberately have no pick id, state, AI, or combat behavior.
        for (const display of map.staticSpriteSpawns) {
          sprites.push({
            x: display.x,
            y: display.y,
            image: getImage(display.spritePath),
            spriteUrl: display.spritePath,
            feetFrac: getMeta(display.spritePath).feetFrac,
            scale: display.scale,
            zOffset: display.zOffset,
            minBright: display.minBright,
          });
        }
        // Props within this squared radius of the party can be overlapped by
        // an enemy in the formation, so they fade in combat. Covers the front
        // slots + staging ranks (depth ≤ ~5); farther props stay for scenery.
        const PROP_FADE_NEAR_SQ = 28;
        for (const p of props) {
          // Doors + levers render as wall-mounted textures, not floor billboards.
          if (p.type === 'door' || p.type === 'lever') continue;
          const near = (p.x - logical.x) ** 2 + (p.y - logical.y) ** 2 <= PROP_FADE_NEAR_SQ;
          const alpha = near ? 1 - hideBlend : 1;
          if (alpha < 0.02) continue; // fully faded out during combat
          const def = PROPS[p.type];
          const url = propSpriteUrl(def, {
            propId: p.id,
            now,
            opened: p.opened,
            looted: p.looted,
          });
          const lastUrl = lastPropUrlRef.current.get(p.id);
          if (
            p.type === 'chest'
            && lastUrl
            && lastUrl !== url
            && def.spritePathEmpty
            && url === def.spritePathEmpty
          ) {
            propCrossfadeRef.current.set(p.id, { fromUrl: lastUrl, toUrl: url, t0: now });
          }
          lastPropUrlRef.current.set(p.id, url);

          const xf = propCrossfadeRef.current.get(p.id);
          const xfActive = xf && now - xf.t0 < CHEST_SPRITE_FADE_MS;
          const pushPropSprite = (spriteUrl: string, aMul: number, pick: boolean) => {
            sprites.push({
              x: p.x,
              y: p.y,
              image: getImage(spriteUrl),
              spriteUrl,
              feetFrac: getMeta(spriteUrl).feetFrac,
              scale: def.spriteScale,
              alpha: alpha * aMul,
              highlight: pick && !combat && p.id === hoveredPropId,
              minBright: p.type === 'campfire' ? 0.9 : undefined,
              pickId: pick ? p.id : undefined,
              pickKind: 'prop',
            });
          };

          if (xfActive && xf) {
            const t = Math.min(1, (now - xf.t0) / CHEST_SPRITE_FADE_MS);
            pushPropSprite(xf.fromUrl, 1 - t, false);
            pushPropSprite(xf.toUrl, t, true);
          } else {
            if (xf) propCrossfadeRef.current.delete(p.id);
            pushPropSprite(url, 1, true);
          }
        }
        // NPCs fade out during combat so formation slides never overlap them.
        for (const n of npcs) {
          if (n.gone || n.hostile) continue; // hostile ones render as enemies
          const alpha = 1 - hideBlend;
          if (alpha < 0.02) continue;
          const def = NPCS[n.type];
          const url = npcSpriteUrl(def, { npcId: n.id, now });
          let rx = n.x, ry = n.y;
          if (n.move) {
            const t = Math.min(1, (now - n.move.t0) / n.move.duration);
            rx = n.move.fromX + (n.x - n.move.fromX) * t;
            ry = n.move.fromY + (n.y - n.move.fromY) * t;
          }
          sprites.push({
            x: rx,
            y: ry,
            image: getImage(url),
            spriteUrl: url,
            feetFrac: getMeta(url).feetFrac,
            alpha,
            highlight: !combat && n.id === hoveredNpcId,
            pickId: combat ? undefined : n.id,
            pickKind: 'npc',
          });
        }

        // Collect light sources: campfires + wall torches + active spell flashes
        const lights: LightSource[] = [];
        for (const p of props) {
          if (p.type === 'campfire') lights.push(campfireLight(p.x, p.y));
        }
        // Wall torches within ~30 tiles — far enough to see flame on distant
        // walls; each light is O(columns) in the raycaster but typical zones
        // have only a handful active at once.
        const TORCH_CULL_SQ = 30 * 30;
        for (const idx of map.torchWalls) {
          const tx = idx % map.width;
          const ty = Math.floor(idx / map.width);
          if ((tx + 0.5 - visual.x) ** 2 + (ty + 0.5 - visual.y) ** 2 > TORCH_CULL_SQ) continue;
          lights.push(torchLight(tx, ty));
        }
        // Spell world-flash lights
        if (vfx) {
          for (const v of vfx) {
            if (v.kind !== 'world-flash') continue;
            const elapsed = now - v.t0;
            if (elapsed < 0 || elapsed >= VFX_WORLD_FLASH_DURATION) continue;
            const fade = 1 - elapsed / VFX_WORLD_FLASH_DURATION;
            // Ease-out, scaled by the flash's own strength (melee << spell).
            const intensity = fade * fade * 1.9 * (v.strength ?? 1);
            lights.push({
              x: v.x, y: v.y, radius: v.radius,
              r: v.r, g: v.g, b: v.b,
              intensity,
              flicker: false,
            });
          }
        }

        raycastRender(ctx, {
          map,
          mapId: fullState.currentMapId,
          px: visual.x,
          py: visual.y,
          angle: visual.angle,
          width: canvas.width,
          height: canvas.height,
          sprites,
          tileset,
          lights,
          now,
        });
      }
      raf = requestAnimationFrame(renderLoop);
    };
    raf = requestAnimationFrame(renderLoop);

    const tick = setInterval(() => {
      const now = performance.now();
      const s = useGame.getState();
      s.tickAnim(now);
      s.tickCombat(now);
      s.pruneDamageFx(now);
      s.pruneFloaters(now);
    }, 16);

    return () => {
      cancelAnimationFrame(raf);
      clearInterval(tick);
      window.removeEventListener('resize', applySize);
    };
  }, []);

  return (
    <div className="viewport" style={{ position: 'relative' }}>
      <canvas ref={canvasRef} width={320} height={LOGICAL_H} />
      <DustOverlay />
    </div>
  );
}
