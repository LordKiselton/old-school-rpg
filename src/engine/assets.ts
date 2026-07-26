/**
 * Asset manifest + progress-tracked preloader.
 *
 * Collects every image URL the game can draw (biome tiles, enemy sprites,
 * props, item icons, spell VFX, party portraits) so the loading screen can
 * warm the browser cache before the player ever sees a frame — no flash of
 * missing textures in the first seconds.
 */
import { BIOMES } from '../world/maps';
import { ENEMIES } from '../data/enemies';
import { NPCS } from '../data/npcs';
import { PROPS } from '../data/props';
import { ITEMS } from '../data/items';
import { SPELLS } from '../data/spells';
import { CLASSES } from '../data/classes';
import { CUTSCENES } from '../data/cutscenes';
import { waitForAsset } from './sprites';

/** Every static image URL referenced by game data. Deduplicated. */
export function collectAssetUrls(): string[] {
  const urls = new Set<string>();

  for (const biome of Object.values(BIOMES)) {
    urls.add(biome.wall);
    urls.add(biome.floor);
    if (biome.ceiling) urls.add(biome.ceiling);
    urls.add(biome.door);
    if (biome.doorQuest) urls.add(biome.doorQuest);
    if (biome.wallTorch) urls.add(biome.wallTorch);
    if (biome.wallDecals) {
      for (const url of Object.values(biome.wallDecals)) {
        if (url) urls.add(url);
      }
    }
    if (biome.wallTall) urls.add(biome.wallTall);
    if (biome.sky) urls.add(biome.sky);
    if (biome.wallTopper) urls.add(biome.wallTopper.url);
  }
  for (const def of Object.values(ENEMIES)) {
    for (const path of Object.values(def.spritePaths)) urls.add(path);
    if (def.idle2) urls.add(def.idle2);
  }
  for (const def of Object.values(NPCS)) {
    urls.add(def.sprite);
    if (def.idle2) urls.add(def.idle2);
  }
  for (const def of Object.values(PROPS)) {
    urls.add(def.spritePath);
    if (def.spritePathOpen) urls.add(def.spritePathOpen);
    if (def.idle2) urls.add(def.idle2);
  }
  for (const def of Object.values(ITEMS)) {
    if (def.spritePath) urls.add(def.spritePath);
  }
  for (const def of Object.values(SPELLS)) {
    if (def.vfxPath) urls.add(def.vfxPath);
    urls.add(`/sprites/spells/${def.id}.png`);
  }
  for (const cut of Object.values(CUTSCENES)) {
    for (const shot of cut.shots) urls.add(shot.image);
  }
  // Portraits: every class × gender × first portrait variant.
  for (const cls of Object.values(CLASSES)) {
    for (const gender of ['m', 'f'] as const) {
      urls.add(`/sprites/portraits/${cls.id}-${gender}-0.png`);
    }
  }
  for (const id of ['inventory', 'character', 'spells', 'quests', 'map', 'settings']) {
    urls.add(`/ui/nav/${id}.png`);
  }
  urls.add('/sprites/ui/xp.png');
  for (const id of [
    'dual-blades', 'heavy-weapons', 'arcana', 'divine',
    'athletics', 'knowledge', 'locks-traps', 'healing',
  ]) {
    urls.add(`/sprites/skills/${id}.png`);
  }

  return [...urls];
}

/**
 * Warm the cache for every asset, reporting fractional progress (0..1).
 * Resolves once all assets have either loaded or failed — a single missing
 * file must never hang the loading screen forever. Always settles after
 * `maxWaitMs` as a final backstop.
 */
export function loadAllAssets(
  onProgress: (fraction: number) => void,
  maxWaitMs = 8000,
): Promise<void> {
  const urls = collectAssetUrls();
  const total = urls.length;
  if (total === 0) {
    onProgress(1);
    return Promise.resolve();
  }

  let done = 0;
  const bump = () => {
    done += 1;
    onProgress(Math.min(1, done / total));
  };

  return new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      onProgress(1);
      resolve();
    };

    const timer = setTimeout(finish, maxWaitMs);

    let pending = total;
    const tick = () => {
      pending -= 1;
      bump();
      if (pending <= 0) {
        clearTimeout(timer);
        finish();
      }
    };

    for (const url of urls) {
      waitForAsset(url, tick);
    }
  });
}
