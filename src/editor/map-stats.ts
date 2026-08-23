import { loadMap, tileAt, type GameMap } from '../world/map';
import { joinLines } from './map-grid';
import type { MapMetaFile } from './map-meta';

export interface MapWalkStats {
  startOk: boolean;
  floorCells: number;
  walkableCells: number;
  objectCells: number;
  farthestSteps: number;
  avgMonsterDist: number | null;
  nearestCampDist: number | null;
  linkedDoors: number;
  totalDoors: number;
}

function isWalkable(map: GameMap, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) return false;
  const t = tileAt(map, x, y);
  if (t === 'floor') return true;
  if (t === 'door') return true;
  return map.questDoors.has(y * map.width + x);
}

function bfsFrom(map: GameMap, ox: number, oy: number): number[] {
  const D = new Array(map.width * map.height).fill(Infinity);
  if (!isWalkable(map, ox, oy)) return D;
  const q: { x: number; y: number }[] = [{ x: ox, y: oy }];
  D[oy * map.width + ox] = 0;
  const dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;
  while (q.length) {
    const { x, y } = q.shift()!;
    const d = D[y * map.width + x];
    for (const [dx, dy] of dirs) {
      const nx = x + dx;
      const ny = y + dy;
      if (!isWalkable(map, nx, ny)) continue;
      const i = ny * map.width + nx;
      if (D[i] <= d + 1) continue;
      D[i] = d + 1;
      q.push({ x: nx, y: ny });
    }
  }
  return D;
}

/** Route / density hints for the map editor (no filesystem). */
export function computeMapWalkStats(lines: string[], meta: MapMetaFile): MapWalkStats {
  const text = joinLines(lines);
  const map = loadMap(text);
  const startOk = map.startX >= 0 && map.startY >= 0;
  let floorCells = 0;
  let walkableCells = 0;
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      const t = tileAt(map, x, y);
      if (t === 'floor') floorCells += 1;
      if (isWalkable(map, x, y)) walkableCells += 1;
    }
  }

  const D = startOk ? bfsFrom(map, map.startX, map.startY) : [];
  let farthestSteps = 0;
  if (D.length) {
    for (const d of D) {
      if (Number.isFinite(d) && d > farthestSteps) farthestSteps = d;
    }
  }

  const monsterDists = map.enemySpawns
    .map((s) => D[s.y * map.width + s.x])
    .filter((d) => Number.isFinite(d)) as number[];
  const avgMonsterDist = monsterDists.length
    ? Math.round(monsterDists.reduce((a, b) => a + b, 0) / monsterDists.length)
    : null;

  const campDists = map.propSpawns
    .filter((p) => p.type === 'campfire')
    .map((p) => D[p.y * map.width + p.x])
    .filter((d) => Number.isFinite(d)) as number[];
  const nearestCampDist = campDists.length ? Math.min(...campDists) : null;

  let totalDoors = 0;
  let linkedDoors = 0;
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      if ((lines[y]?.[x] ?? '') !== 'D') continue;
      totalDoors += 1;
      const key = `${x},${y}`;
      if (meta.doors[key]?.to) linkedDoors += 1;
    }
  }

  let objectCells = 0;
  for (const row of lines) {
    for (const ch of row) {
      if (ch !== '#' && ch !== '.' && ch !== 'H' && ch !== '_') objectCells += 1;
    }
  }

  return {
    startOk,
    floorCells,
    walkableCells,
    objectCells,
    farthestSteps,
    avgMonsterDist,
    nearestCampDist,
    linkedDoors,
    totalDoors,
  };
}
