import { useEffect, useRef } from 'react';
import { render as raycastRender, type SpriteRender } from '../engine/raycaster';
import { useGame } from '../engine/state';
import { ENEMIES } from '../data/enemies';
import { PROPS } from '../data/props';
import { getImage, getMeta, preload } from '../engine/sprites';
import { DEATH_HOLD_MS, VFX_SHAKE_DURATION, VFX_WORLD_FLASH_DURATION } from '../combat/vfx';
import { BIOMES, MAP_BIOMES } from '../world/maps';
import { campfireLight, type LightSource } from '../engine/lighting';
import { DustOverlay } from './DustOverlay';

const LOGICAL_W = 320;
const LOGICAL_H = 200;
const SHAKE_PIXELS = 14;
const PROMOTE_FADE_MS = 350;
const DEATH_FADE_MS = 500;

export function Viewport() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    // Preload all biome textures + props + enemy sprites up-front so map
    // transitions don't have a flash of missing-texture.
    const urls: string[] = [];
    for (const biome of Object.values(BIOMES)) {
      urls.push(biome.wall, biome.floor, biome.door);
      if (biome.sky) urls.push(biome.sky);
      if (biome.wallTopper) urls.push(biome.wallTopper.url);
    }
    for (const def of Object.values(ENEMIES)) {
      for (const path of Object.values(def.spritePaths)) urls.push(path);
    }
    for (const def of Object.values(PROPS)) {
      urls.push(def.spritePath);
      if (def.spritePathOpen) urls.push(def.spritePathOpen);
    }
    preload(urls);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;

    let raf = 0;
    let lastShakeWasZero = true;
    const renderLoop = () => {
      const now = performance.now();
      const fullState = useGame.getState();
      const { map, visual, enemies, combat, props, hoveredEnemyId, hoveredPropId } = fullState;

      // Shake offset from active vfx
      let shakeX = 0;
      let shakeY = 0;
      const vfx = fullState.combat?.vfx;
      if (vfx && vfx.length > 0) {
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
      if (shakeX || shakeY) {
        canvas.style.transform = `translate(${shakeX.toFixed(1)}px, ${shakeY.toFixed(1)}px)`;
        lastShakeWasZero = false;
      } else if (!lastShakeWasZero) {
        canvas.style.transform = '';
        lastShakeWasZero = true;
      }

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
          if (combat) {
            const inSlot = combat.frontSlots.some((s) => s.enemyId === e.id);
            if (!inSlot) continue;
          }
          const spriteState = e.hp <= 0 ? 'hit' : e.state;
          const url = ENEMIES[e.type].spritePaths[spriteState];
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
          sprites.push({
            x: e.x,
            y: e.y,
            image: getImage(url),
            feetFrac: getMeta(url).feetFrac,
            alpha,
            highlight: combat != null && e.hp > 0 && e.id === hoveredEnemyId,
          });
        }
        for (const p of props) {
          // Doors render as wall-mounted tile texture, not floor billboards.
          if (p.type === 'door') continue;
          const def = PROPS[p.type];
          const url = p.opened && def.spritePathOpen ? def.spritePathOpen : def.spritePath;
          sprites.push({
            x: p.x,
            y: p.y,
            image: getImage(url),
            feetFrac: getMeta(url).feetFrac,
            highlight: !combat && p.id === hoveredPropId,
          });
        }
        // Collect light sources: campfires + active spell VFX flashes
        const lights: LightSource[] = [];
        for (const p of props) {
          if (p.type === 'campfire') lights.push(campfireLight(p.x, p.y));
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
          px: visual.x,
          py: visual.y,
          angle: visual.angle,
          width: LOGICAL_W,
          height: LOGICAL_H,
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
    }, 16);

    return () => {
      cancelAnimationFrame(raf);
      clearInterval(tick);
    };
  }, []);

  return (
    <div className="viewport" style={{ position: 'relative' }}>
      <canvas ref={canvasRef} width={LOGICAL_W} height={LOGICAL_H} />
      <DustOverlay />
    </div>
  );
}
