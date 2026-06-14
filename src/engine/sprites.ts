const imgCache = new Map<string, HTMLImageElement>();
const metaCache = new Map<string, SpriteMeta>();
const warnedUrls = new Set<string>();

export interface SpriteMeta {
  feetFrac: number;
}

const DEFAULT_META: SpriteMeta = { feetFrac: 1.0 };

export function getImage(url: string): HTMLImageElement {
  let img = imgCache.get(url);
  if (!img) {
    img = new Image();
    img.addEventListener('load', () => onImageLoad(url, img!), { once: true });
    img.src = url;
    if (img.complete && img.naturalWidth > 0) {
      queueMicrotask(() => onImageLoad(url, img!));
    }
    imgCache.set(url, img);
  }
  return img;
}

export function getMeta(url: string): SpriteMeta {
  const cached = metaCache.get(url);
  if (cached) return cached;
  // Compute synchronously the moment the image is decodable, so a sprite's
  // very first drawn frame already uses the correct feet anchor instead of
  // the default (which would render it floating, then snap down once the
  // async load handler eventually ran).
  const img = imgCache.get(url);
  if (img && img.complete && img.naturalWidth > 0) {
    computeMeta(url, img);
    return metaCache.get(url) ?? DEFAULT_META;
  }
  return DEFAULT_META;
}

export function preload(urls: string[]): void {
  for (const u of urls) getImage(u);
}

export function imageWidth(s: HTMLImageElement): number {
  return s.naturalWidth;
}

export function imageHeight(s: HTMLImageElement): number {
  return s.naturalHeight;
}

export function imageReady(s: HTMLImageElement): boolean {
  return s.complete && s.naturalWidth > 0;
}

function onImageLoad(url: string, img: HTMLImageElement) {
  warnIfOpaqueBg(url, img);
  computeMeta(url, img);
}

/**
 * Sample the 4 corner pixels. If all are very dark with full alpha, the
 * generator likely returned a solid background instead of a transparent
 * alpha channel. The sprite will render as a colored square — the artist
 * needs to fix the source asset (regenerate or chroma-key in GIMP).
 *
 * We don't auto-fix at runtime — that would silently mask future bugs
 * and can eat legitimate dark pixels (armor, hair, shadows).
 */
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
    const a = data[i + 3];
    const sum = data[i] + data[i + 1] + data[i + 2];
    if (a < 250 || sum > 30) return;
  }
  warnedUrls.add(url);
  console.warn(
    `[sprites] "${url}" has an opaque dark background — will render as a square. ` +
      `Fix the source asset: regenerate with proper alpha, or use GIMP ` +
      `(Color → Color to Alpha → black) and overwrite the file.`,
  );
}

function computeMeta(url: string, img: HTMLImageElement) {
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
