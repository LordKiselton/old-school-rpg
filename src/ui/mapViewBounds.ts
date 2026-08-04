/** Shared helpers for HUD minimap + full-map overlay. */
import type { GameMap } from '../world/map';

/** Inclusive tile bbox covering every visited cell + the party, with padding. */
export function exploredBounds(
  visited: Set<number>,
  map: Pick<GameMap, 'width' | 'height'>,
  partyX: number,
  partyY: number,
  pad = 1,
): { x0: number; y0: number; x1: number; y1: number } {
  let minX = partyX;
  let maxX = partyX;
  let minY = partyY;
  let maxY = partyY;
  for (const i of visited) {
    const x = i % map.width;
    const y = (i / map.width) | 0;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return {
    x0: Math.max(0, minX - pad),
    y0: Math.max(0, minY - pad),
    x1: Math.min(map.width - 1, maxX + pad),
    y1: Math.min(map.height - 1, maxY + pad),
  };
}
