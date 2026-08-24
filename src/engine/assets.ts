/**
 * Asset manifest + progress-tracked preloader.
 *
 * Boot warming uses bare Image() only — never chroma-key processing.
 * The menu is not gated on this completing (see App fail-safe).
 */
import { BIOMES } from '../world/maps';
import { ENEMIES } from '../data/enemies';
import { NPCS } from '../data/npcs';
import { PROPS } from '../data/props';
import { ITEMS } from '../data/items';
import { SPELLS } from '../data/spells';
import { CLASSES } from '../data/classes';
import { CUTSCENES } from '../data/cutscenes';
import { assetUrl } from './asset-url';

export { assetUrl, assetPathKey, withPublicBase, ASSET_CACHE_VER } from './asset-url';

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
    if (def.spritePathEmpty) urls.add(def.spritePathEmpty);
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

/** Minimum set so the menu shell looks complete before the rest warms. */
export function collectBootAssetUrls(): string[] {
  const urls = new Set<string>([
    '/ui/menu-bg.png',
    '/ui/menu-bg-lightning.png',
  ]);
  for (const id of ['inventory', 'character', 'spells', 'quests', 'map', 'settings']) {
    urls.add(`/ui/nav/${id}.png`);
  }
  const stone = BIOMES.stone;
  if (stone) {
    urls.add(stone.wall);
    urls.add(stone.floor);
    if (stone.ceiling) urls.add(stone.ceiling);
    urls.add(stone.door);
    if (stone.doorQuest) urls.add(stone.doorQuest);
    if (stone.wallTorch) urls.add(stone.wallTorch);
  }
  return [...urls];
}

function warmImage(url: string, onSettle: () => void): void {
  const img = new Image();
  let settled = false;
  const done = () => {
    if (settled) return;
    settled = true;
    onSettle();
  };
  img.addEventListener('load', done, { once: true });
  img.addEventListener('error', done, { once: true });
  img.src = assetUrl(url);
  if (img.complete) queueMicrotask(done);
}

function loadUrlList(
  urls: string[],
  onProgress: (fraction: number) => void,
  maxWaitMs: number,
): Promise<void> {
  const total = urls.length;
  if (total === 0) {
    onProgress(1);
    return Promise.resolve();
  }

  let done = 0;
  let settled = false;

  return new Promise<void>((resolve) => {
    const finish = () => {
      if (settled) return;
      settled = true;
      onProgress(1);
      resolve();
    };

    const timer = window.setTimeout(finish, maxWaitMs);

    const tick = () => {
      done += 1;
      onProgress(Math.min(1, done / total));
      if (done >= total) {
        window.clearTimeout(timer);
        finish();
      }
    };

    for (const url of urls) warmImage(url, tick);
  });
}

/**
 * Warm boot assets; always resolves (never rejects).
 * Background-warms the rest after boot list finishes or times out.
 */
export function loadAllAssets(
  onProgress: (fraction: number) => void,
  maxWaitMs = 2000,
): Promise<void> {
  try {
    const boot = collectBootAssetUrls();
    return loadUrlList(boot, onProgress, maxWaitMs)
      .then(() => {
        try {
          const all = collectAssetUrls();
          const bootSet = new Set(boot);
          for (const url of all) {
            if (!bootSet.has(url)) warmImage(url, () => {});
          }
        } catch (err) {
          console.warn('[assets] background warm failed', err);
        }
      })
      .catch((err) => {
        console.warn('[assets] boot warm failed', err);
        onProgress(1);
      });
  } catch (err) {
    console.warn('[assets] boot setup failed', err);
    onProgress(1);
    return Promise.resolve();
  }
}
