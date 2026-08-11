/**
 * Secret passages: lever (`!`) toggles linked secret wall (`_`).
 * Open → floor; close blocked if the gap is occupied. Slide dir = toward
 * an adjacent secret-wall pocket (for toast / future VFX).
 */
import type { GameMap } from '../world/map';
import type { MapId } from '../world/maps';
import type { Enemy } from '../world/enemy';
import type { Npc } from '../world/npc';
import type { MapLeverLink } from '../editor/map-meta';

export type SlideDir = 'N' | 'E' | 'S' | 'W';

const SLIDE_LABEL: Record<SlideDir, string> = {
  N: 'на север',
  E: 'на восток',
  S: 'на юг',
  W: 'на запад',
};

export function secretKey(x: number, y: number): string {
  return `${x},${y}`;
}

export function parseSecretKey(key: string): { x: number; y: number } | null {
  const [xs, ys] = key.split(',');
  const x = Number(xs);
  const y = Number(ys);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  return { x, y };
}

/** Apply persisted open secrets onto a freshly built map (mutates tiles). */
export function applyOpenedSecrets(map: GameMap, opened: Iterable<string>): void {
  for (const key of opened) {
    const p = parseSecretKey(key);
    if (!p) continue;
    const i = p.y * map.width + p.x;
    if (!map.secretWalls.has(i)) continue;
    if (p.x < 0 || p.y < 0 || p.x >= map.width || p.y >= map.height) continue;
    map.tiles[i] = 'floor';
  }
}

/** Prefer orthogonal neighbor that is still a secret-wall cell (pocket). */
export function slideDirForSecretWall(map: GameMap, wx: number, wy: number): SlideDir | null {
  const dirs: { d: SlideDir; x: number; y: number }[] = [
    { d: 'E', x: wx + 1, y: wy },
    { d: 'W', x: wx - 1, y: wy },
    { d: 'S', x: wx, y: wy + 1 },
    { d: 'N', x: wx, y: wy - 1 },
  ];
  for (const { d, x, y } of dirs) {
    if (x < 0 || y < 0 || x >= map.width || y >= map.height) continue;
    const i = y * map.width + x;
    if (map.secretWalls.has(i) && map.tiles[i] === 'wall') return d;
  }
  return null;
}

export function slideDirLabel(dir: SlideDir | null): string {
  return dir ? SLIDE_LABEL[dir] : '';
}

export function cellOccupied(
  x: number,
  y: number,
  partyX: number,
  partyY: number,
  enemies: Enemy[],
  npcs: Npc[],
): boolean {
  if (partyX === x && partyY === y) return true;
  if (enemies.some((e) => e.hp > 0 && Math.round(e.x) === x && Math.round(e.y) === y)) {
    return true;
  }
  if (npcs.some((n) => !n.gone && Math.round(n.x) === x && Math.round(n.y) === y)) {
    return true;
  }
  return false;
}

/**
 * Keep lever wall overlays in sync with opened secrets.
 * `lever` = up (new-wall-lever-1), `leverOpen` = down (new-wall-lever-2).
 * Mutates `map.wallDecals` (caller should pass a fresh Map if immutability matters).
 */
export function syncLeverWallDecals(
  map: GameMap,
  mapId: MapId,
  openedSecrets: ReadonlySet<string>,
  props: ReadonlyArray<{ type: string; x: number; y: number }>,
  resolveLink: (mapId: MapId, x: number, y: number) => MapLeverLink | null,
): void {
  for (const p of props) {
    if (p.type !== 'lever') continue;
    const i = p.y * map.width + p.x;
    const link = resolveLink(mapId, p.x, p.y);
    const open = !!(link && openedSecrets.has(secretKey(link.wallX, link.wallY)));
    map.wallDecals.set(i, open ? 'leverOpen' : 'lever');
  }
}
