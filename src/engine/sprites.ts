import {
  applyChromaKeyToImageData,
  isChromaPixel,
  SPRITE_CHROMA_HEX,
} from './sprite-chroma';
import { assetUrl, assetPathKey } from './asset-url';

const sourceCache = new Map<string, HTMLImageElement>();
const processedCache = new Map<string, HTMLCanvasElement>();
const metaCache = new Map<string, SpriteMeta>();
const alphaCache = new Map<string, { w: number; h: number; a: Uint8Array } | null>();
const warnedUrls = new Set<string>();

export interface SpriteMeta {
  feetFrac: number;
}

const DEFAULT_META: SpriteMeta = { feetFrac: 1.0 };

export type SpriteImage = HTMLImageElement | HTMLCanvasElement;

/**
 * Chroma-key billboards (enemies / NPCs / props / VFX).
 * Skip tiles and opaque UI tiles (spells, items, skills, portraits, ui).
 */
function shouldChromaKey(url: string): boolean {
  const path = assetPathKey(url);
  if (!path.startsWith('/sprites/')) return false;
  if (path.startsWith('/sprites/tiles/')) return false;
  if (path.startsWith('/sprites/spells/')) return false;
  if (path.startsWith('/sprites/items/')) return false;
  if (path.startsWith('/sprites/skills/')) return false;
  if (path.startsWith('/sprites/portraits/')) return false;
  if (path.startsWith('/sprites/ui/')) return false;
  return true;
}

export function getImage(url: string): SpriteImage {
  const src = assetUrl(url);
  if (shouldChromaKey(src)) {
    const processed = processedCache.get(src);
    if (processed) return processed;
  } else {
    const cached = sourceCache.get(src);
    if (cached) return cached;
  }

  let img = sourceCache.get(src);
  if (!img) {
    img = new Image();
    img.addEventListener(
      'load',
      () => {
        try {
          onSourceLoad(src, img!);
        } catch (err) {
          console.warn(`[sprites] process failed for ${src}`, err);
        }
      },
      { once: true },
    );
    img.src = src;
    if (img.complete && img.naturalWidth > 0) {
      queueMicrotask(() => {
        try {
          onSourceLoad(src, img!);
        } catch (err) {
          console.warn(`[sprites] process failed for ${src}`, err);
        }
      });
    }
    sourceCache.set(src, img);
  }
  return img;
}

/** True when the asset is decoded (and chroma-processed, if applicable). */
export function assetReady(url: string): boolean {
  const src = assetUrl(url);
  if (shouldChromaKey(src)) return processedCache.has(src);
  const img = sourceCache.get(src);
  return !!img && img.complete && img.naturalWidth > 0;
}

export function getMeta(url: string): SpriteMeta {
  const src = assetUrl(url);
  const cached = metaCache.get(src);
  if (cached) return cached;
  if (shouldChromaKey(src)) {
    const processed = processedCache.get(src);
    if (processed) {
      computeMeta(src, processed);
      return metaCache.get(src) ?? DEFAULT_META;
    }
  } else {
    const img = sourceCache.get(src);
    if (img && img.complete && img.naturalWidth > 0) {
      computeMetaFromSource(src, img);
      return metaCache.get(src) ?? DEFAULT_META;
    }
  }
  return DEFAULT_META;
}

/** Alpha map for pointer picking — keyed by asset URL, not canvas identity. */
export function getSpriteAlphaMap(url: string): { w: number; h: number; a: Uint8Array } | null {
  const src = assetUrl(url);
  const cached = alphaCache.get(src);
  if (cached !== undefined) return cached;

  const fromCanvas = (canvas: HTMLCanvasElement) => {
    const w = canvas.width;
    const h = canvas.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      alphaCache.set(src, null);
      return null;
    }
    let data: Uint8ClampedArray;
    try {
      data = ctx.getImageData(0, 0, w, h).data;
    } catch {
      alphaCache.set(src, null);
      return null;
    }
    const a = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) a[i] = data[i * 4 + 3];
    const entry = { w, h, a };
    alphaCache.set(src, entry);
    return entry;
  };

  const processed = processedCache.get(src);
  if (processed) return fromCanvas(processed);

  // Transparent PNGs that skip chroma still need an alpha map for hover/click.
  const img = sourceCache.get(src);
  if (img && img.complete && img.naturalWidth > 0) {
    const c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      alphaCache.set(src, null);
      return null;
    }
    ctx.drawImage(img, 0, 0);
    return fromCanvas(c);
  }

  return null;
}

export function waitForAsset(url: string, onSettle: () => void): void {
  const src = assetUrl(url);
  getImage(src);
  if (assetReady(src)) {
    queueMicrotask(onSettle);
    return;
  }
  const img = sourceCache.get(src);
  if (!img) {
    queueMicrotask(onSettle);
    return;
  }
  const done = () => onSettle();
  if (img.complete) {
    queueMicrotask(done);
    return;
  }
  img.addEventListener('load', done, { once: true });
  img.addEventListener('error', onSettle, { once: true });
}

export function preload(urls: string[]): void {
  for (const u of urls) getImage(u);
}

export function imageWidth(s: SpriteImage): number {
  return s instanceof HTMLImageElement ? s.naturalWidth : s.width;
}

export function imageHeight(s: SpriteImage): number {
  return s instanceof HTMLImageElement ? s.naturalHeight : s.height;
}

export function imageReady(s: SpriteImage): boolean {
  if (s instanceof HTMLImageElement) return s.complete && s.naturalWidth > 0;
  return s.width > 0 && s.height > 0;
}

function onSourceLoad(url: string, img: HTMLImageElement) {
  if (shouldChromaKey(url)) {
    warnIfOpaqueBg(url, img);
    const canvas = processSpriteSource(img);
    processedCache.set(url, canvas);
    alphaCache.delete(url);
    computeMeta(url, canvas);
    return;
  }
  computeMetaFromSource(url, img);
}

function processSpriteSource(img: HTMLImageElement): HTMLCanvasElement {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return c;
  ctx.drawImage(img, 0, 0);
  try {
    const imageData = ctx.getImageData(0, 0, w, h);
    applyChromaKeyToImageData(imageData.data, w, h);
    ctx.putImageData(imageData, 0, 0);
  } catch {
    // getImageData can fail on tainted canvas — fall back to raw blit.
  }
  return c;
}

function warnIfOpaqueBg(url: string, img: HTMLImageElement) {
  if (warnedUrls.has(url)) return;
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  if (w < 4 || h < 4) return;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  ctx.drawImage(img, 0, 0);
  let data: Uint8ClampedArray;
  try {
    data = ctx.getImageData(0, 0, w, h).data;
  } catch {
    return;
  }
  const corners: Array<[number, number]> = [
    [0, 0],
    [w - 1, 0],
    [0, h - 1],
    [w - 1, h - 1],
  ];
  for (const [x, y] of corners) {
    const i = (y * w + x) * 4;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const a = data[i + 3];
    if (a < 250) return; // already transparent PNG
    if (isChromaPixel(r, g, b, a)) return; // keyed at load
    const sum = r + g + b;
    if (sum > 30) return; // not a dark opaque slab
  }
  warnedUrls.add(url);
  console.warn(
    `[sprites] "${url}" has an opaque dark background — will render as a square. ` +
      `Use a transparent PNG, or fill the background with chroma ${SPRITE_CHROMA_HEX} ` +
      `(the engine keys it out automatically).`,
  );
}

function computeMetaFromSource(url: string, img: HTMLImageElement) {
  if (metaCache.has(url)) return;
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  if (w === 0 || h === 0) return;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  ctx.drawImage(img, 0, 0);
  let data: Uint8ClampedArray;
  try {
    data = ctx.getImageData(0, 0, w, h).data;
  } catch {
    return;
  }
  scanFeetRow(url, w, h, data);
}

function computeMeta(url: string, canvas: HTMLCanvasElement) {
  if (metaCache.has(url)) return;
  const w = canvas.width;
  const h = canvas.height;
  if (w === 0 || h === 0) return;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  let data: Uint8ClampedArray;
  try {
    data = ctx.getImageData(0, 0, w, h).data;
  } catch {
    return;
  }
  scanFeetRow(url, w, h, data);
}

function scanFeetRow(url: string, w: number, h: number, data: Uint8ClampedArray) {
  let feetRow = h - 1;
  outer: for (let y = h - 1; y >= 0; y--) {
    for (let x = 0; x < w; x++) {
      const a = data[(y * w + x) * 4 + 3];
      if (a > 32) {
        feetRow = y;
        break outer;
      }
    }
  }
  metaCache.set(url, { feetFrac: (feetRow + 1) / h });
}
