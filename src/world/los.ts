import type { GameMap } from './map';
import { tileAt } from './map';

export function hasLineOfSight(
  map: GameMap,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): boolean {
  const dx = Math.abs(x2 - x1);
  const dy = Math.abs(y2 - y1);
  const sx = x1 < x2 ? 1 : -1;
  const sy = y1 < y2 ? 1 : -1;
  let err = dx - dy;
  let x = x1;
  let y = y1;
  for (let i = 0; i < 200; i++) {
    if (x === x2 && y === y2) return true;
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      x += sx;
    }
    if (e2 < dx) {
      err += dx;
      y += sy;
    }
    if (x === x2 && y === y2) return true;
    if (tileAt(map, x, y) === 'wall') return false;
  }
  return false;
}
