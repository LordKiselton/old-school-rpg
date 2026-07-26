/**
 * Asset manifest + progress-tracked preloader.
 *
 * Boot must NOT go through chroma-key processing (getImage/waitForAsset): that
 * can freeze the main thread for a long time when many large PNGs are already
 * in the HTTP cache — the loading bar stays at 0% with no paints.
 *
 * Warming here only decodes images via a bare Image(). Sprite chroma runs
 * lazily the first time gameplay asks for a billboard.
 */
import { BIOMES } from '../world/maps';
import { ENEMIES } from '../data/enemies';
import { NPCS } from '../data/npcs';
import { PROPS } from '../data/props';
import { ITEMS } from '../data/items';
import { SPELLS } from '../data/spells';
import { CLASSES } from '../data/classes';
import { CUTSCENES } from '../data/cutscenes';

/** Bump when replacing files at stable public/ URLs so browsers skip stale cache. */
export const ASSET_CACHE_VER = '20260727a';

export function assetUrl(path: string): string {
  if (!path || path.startsWith('data:') || path.includes('://')) return path;
  if (path.includes(`v=${ASSET_CACHE_VER}`)) return path;
  const join = path.includes('?') ? '&' : '?';
  return `${path}${join}v=${ASSET_CACHE_VER}`;
}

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
  // Stone biome only — demo start map; skip grass/sky until needed.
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
 * Fast path for the loading screen: menu + stone tiles only, short backstop.
 * Kicks off full-cache warming in the background after boot resolves.
 */
export function loadAllAssets(
  onProgress: (fraction: number) => void,
  maxWaitMs = 2500,
): Promise<void> {
  const boot = collectBootAssetUrls();
  return loadUrlList(boot, onProgress, maxWaitMs).then(() => {
    // Warm the rest without blocking the menu (no chroma here).
    const all = collectAssetUrls();
    const bootSet = new Set(boot);
    const rest = all.filter((u) => !bootSet.has(u));
    for (const url of rest) warmImage(url, () => {});
  });
}
