/** Magenta chroma key for AI-generated sprite PNGs.
 *  Real transparent PNGs (old assets) keep their alpha; only pixels matching
 *  this color (within tolerance) are keyed out at load time. */
export const SPRITE_CHROMA = { r: 255, g: 0, b: 255 } as const;
export const SPRITE_CHROMA_HEX = '#FF00FF';
/** Max per-channel delta from SPRITE_CHROMA (Chebyshev distance).
 *  Generators often output pink RGB (~240,0,210) without alpha — needs ~52. */
export const SPRITE_CHROMA_TOLERANCE = 52;

export function isChromaPixel(r: number, g: number, b: number, a: number): boolean {
  if (a < 16) return true;
  const cheb = Math.max(
    Math.abs(r - SPRITE_CHROMA.r),
    Math.abs(g - SPRITE_CHROMA.g),
    Math.abs(b - SPRITE_CHROMA.b),
  );
  if (cheb <= SPRITE_CHROMA_TOLERANCE) return true;
  // Fallback for pink RGB exports that drift further on the blue channel.
  if (r >= 200 && g <= 55 && b >= 165 && r - g >= 120) return true;
  return false;
}

/** Anti-aliased fringe at the silhouette — darker pink, not exact #FF00FF. */
function isSpillPink(r: number, g: number, b: number): boolean {
  if (g > 90) return false;
  if (r < 90 || b < 90) return false;
  if (r + b < g * 3) return false;
  return r >= g * 1.3 && b >= g * 1.3;
}

/** Final alpha after PNG alpha + optional chroma removal. */
export function effectiveSpriteAlpha(r: number, g: number, b: number, a: number): number {
  if (isChromaPixel(r, g, b, a)) return 0;
  return a;
}

export function applyChromaKeyToImageData(
  data: Uint8ClampedArray,
  width: number,
  height: number,
): void {
  const n = width * height;

  for (let i = 0; i < n; i++) {
    const p = i * 4;
    const a = effectiveSpriteAlpha(data[p], data[p + 1], data[p + 2], data[p + 3]);
    data[p + 3] = a;
    if (a === 0) {
      data[p] = 0;
      data[p + 1] = 0;
      data[p + 2] = 0;
    }
  }

  // Starting from the canvas edge, remove every connected pink anti-alias
  // fringe. Generators often leave diagonal or wider pink blends that two
  // 4-neighbour passes cannot reach. Limiting this to the exterior preserves
  // any isolated detail inside the sprite.
  const alpha = new Uint8Array(n);
  for (let i = 0; i < n; i++) alpha[i] = data[i * 4 + 3];

  const outside = new Uint8Array(n);
  const queue: number[] = [];
  const addOutside = (i: number) => {
    if (outside[i] !== 0) return;
    outside[i] = 1;
    queue.push(i);
  };

  for (let x = 0; x < width; x++) {
    const top = x;
    const bottom = (height - 1) * width + x;
    if (alpha[top] === 0) addOutside(top);
    if (alpha[bottom] === 0) addOutside(bottom);
  }
  for (let y = 1; y + 1 < height; y++) {
    const left = y * width;
    const right = left + width - 1;
    if (alpha[left] === 0) addOutside(left);
    if (alpha[right] === 0) addOutside(right);
  }

  for (let cursor = 0; cursor < queue.length; cursor++) {
    const i = queue[cursor];
    const x = i % width;
    const y = Math.floor(i / width);

    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
        const ni = ny * width + nx;
        if (outside[ni] !== 0) continue;

        if (alpha[ni] === 0) {
          addOutside(ni);
          continue;
        }

        const p = ni * 4;
        if (isSpillPink(data[p], data[p + 1], data[p + 2])) {
          alpha[ni] = 0;
          addOutside(ni);
        }
      }
    }
  }

  for (let i = 0; i < n; i++) {
    const p = i * 4;
    data[p + 3] = alpha[i];
    if (alpha[i] === 0) {
      data[p] = 0;
      data[p + 1] = 0;
      data[p + 2] = 0;
    }
  }
}
