import type { GameMap } from './map';
import { tileAt } from './map';

/** A tile that blocks sight: walls and CLOSED doors. (An opened in-map door is
 *  carved to floor, so it no longer blocks.) */
function blocksSight(map: GameMap, x: number, y: number): boolean {
  const t = tileAt(map, x, y);
  return t === 'wall' || t === 'door';
}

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
    let nx = x;
    let ny = y;
    if (e2 > -dy) {
      err -= dy;
      nx += sx;
    }
    if (e2 < dx) {
      err += dx;
      ny += sy;
    }
    // Diagonal step: a wall is a hard barrier, so don't let the ray slip past
    // a wall edge. If EITHER cell flanking the diagonal is a wall, sight is
    // blocked (prevents engaging an enemy "just behind the wall" you walk by).
    if (nx !== x && ny !== y) {
      if (blocksSight(map, nx, y) || blocksSight(map, x, ny)) return false;
    }
    x = nx;
    y = ny;
    if (x === x2 && y === y2) return true;
    if (blocksSight(map, x, y)) return false;
  }
  return false;
}
