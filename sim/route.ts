/**
 * Gold-path routing for the headless balance sim.
 * Entry points come from door meta exits; walk costs from real BFS.
 */
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { ENEMIES, type EnemyType } from '../src/data/enemies';
import { isCombatAdjacent } from '../src/world/adjacency';
import { loadMap, tileAt, type GameMap } from '../src/world/map';
import { expandCombatCluster } from '../src/world/adjacency';
import type { ChestTier } from '../src/data/props';

export const FIGHT_CAP = 6;

export interface Encounter {
  enemies: EnemyType[];
  cells: { x: number; y: number }[];
  dist: number;
  isBoss: boolean;
  zone: string;
  /** Nearest campfire BFS-distance at or before this fight (within the zone). */
  campfireDist: number | null;
  /** Grid steps from previous position (prev fight / zone entry) to this pack. */
  walkFromPrev: number;
}

export interface ChestSite {
  x: number;
  y: number;
  tier: ChestTier;
}

export interface ZoneLoad {
  zone: string;
  file: string;
  map: GameMap;
  entry: { x: number; y: number };
  entryOk: boolean;
  encounters: Encounter[];
  chests: Map<number, ChestSite[]>;
  campfires: { x: number; y: number; dist: number }[];
  exitDoor: { x: number; y: number } | null;
  exitWalkFromLastFight: number;
}

export interface QuestReturnLeg {
  label: string;
  zone: string;
  tiles: number;
  /** If set, runner may rest here and set a campfire checkpoint. */
  campfire?: { x: number; y: number };
  dialogueSec?: number;
  portal?: boolean;
}

export interface GoldCampaign {
  encounters: Encounter[];
  /** Chest sites keyed by global encounter index. */
  chests: Map<number, ChestSite[]>;
  zones: ZoneLoad[];
  /** After minotaur, before crimson: return for key + open Q. */
  questReturn: QuestReturnLeg[];
  questReturnTiles: number;
  portalHops: number;
  totalWalkTiles: number;
  routeTrusted: boolean;
  trustNotes: string[];
}

type ZoneSpec = {
  file: string;
  zone: string;
  /** Spawn tile when entering from the previous gold-path door. Null = map `S`. */
  entry: { x: number; y: number } | null;
  /** Door on this map leading to the next gold-path zone (null for crimson). */
  exitDoor: { x: number; y: number } | null;
};

/** Live demo gold path — entries are destination exitX/Y from previous zone meta. */
export const GOLD_ZONE_SPECS: ZoneSpec[] = [
  { file: 'm1-entry.txt', zone: 'entry', entry: null, exitDoor: { x: 31, y: 10 } },
  { file: 'm1-bayun.txt', zone: 'bayun', entry: { x: 2, y: 8 }, exitDoor: { x: 13, y: 1 } },
  {
    file: 'm1-garrison.txt',
    zone: 'garrison',
    entry: { x: 19, y: 35 },
    exitDoor: { x: 37, y: 15 },
  },
  { file: 'm-minotaur.txt', zone: 'minotaur', entry: { x: 1, y: 5 }, exitDoor: { x: 0, y: 5 } },
  { file: 'm-crimson.txt', zone: 'crimson', entry: { x: 8, y: 1 }, exitDoor: null },
];

export const SCALES_SPEC: ZoneSpec = {
  file: 'm1-scales.txt',
  zone: 'scales',
  entry: { x: 2, y: 18 },
  exitDoor: { x: 1, y: 18 },
};

function findFile(rel: string): string {
  let dir = process.cwd();
  for (let i = 0; i < 6; i++) {
    if (existsSync(join(dir, rel))) return join(dir, rel);
    dir = dirname(dir);
  }
  dir = dirname(fileURLToPath(import.meta.url));
  for (let i = 0; i < 6; i++) {
    if (existsSync(join(dir, rel))) return join(dir, rel);
    dir = dirname(dir);
  }
  throw new Error(`Не нашёл ${rel}`);
}

export function readMapFile(file: string): GameMap {
  return loadMap(readFileSync(findFile(`src/world/maps/${file}`), 'utf8'));
}

function isWalkable(map: GameMap, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) return false;
  const t = tileAt(map, x, y);
  // Q quest-doors are stored as tile 'door' + questDoors set.
  if (t === 'floor' || t === 'door') return true;
  return map.questDoors.has(y * map.width + x);
}

/** BFS distances from a specific origin (not necessarily map.start). */
export function bfsFrom(map: GameMap, ox: number, oy: number): number[] {
  const D = new Array(map.width * map.height).fill(Infinity);
  if (!isWalkable(map, ox, oy)) return D;
  const q: [number, number][] = [[ox, oy]];
  D[oy * map.width + ox] = 0;
  while (q.length) {
    const [x, y] = q.shift()!;
    const d = D[y * map.width + x];
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = x + dx;
      const ny = y + dy;
      if (!isWalkable(map, nx, ny)) continue;
      const i = ny * map.width + nx;
      if (D[i] !== Infinity) continue;
      D[i] = d + 1;
      q.push([nx, ny]);
    }
  }
  return D;
}

export function bfsDist(
  map: GameMap,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const D = bfsFrom(map, ax, ay);
  const d = D[by * map.width + bx];
  return Number.isFinite(d) ? d : 0;
}

/** Shortest walkable path (4-neighbour BFS), start → goal inclusive. */
export function shortestPath(
  map: GameMap,
  sx: number,
  sy: number,
  tx: number,
  ty: number,
): { x: number; y: number }[] | null {
  const D = bfsFrom(map, sx, sy);
  const goal = ty * map.width + tx;
  if (!Number.isFinite(D[goal])) return null;
  const path: { x: number; y: number }[] = [];
  let x = tx;
  let y = ty;
  path.push({ x, y });
  while (x !== sx || y !== sy) {
    const cur = D[y * map.width + x];
    let next: { x: number; y: number } | null = null;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const nx = x + dx;
      const ny = y + dy;
      if (!isWalkable(map, nx, ny)) continue;
      const d = D[ny * map.width + nx];
      if (d === cur - 1) {
        next = { x: nx, y: ny };
        break;
      }
    }
    if (!next) return null;
    x = next.x;
    y = next.y;
    path.push({ x, y });
  }
  path.reverse();
  return path;
}

export interface RushToExitResult {
  pathReachable: boolean;
  pathTiles: number;
  /** Encounter packs triggered (Chebyshev ≤1 from path). */
  fightsOnPath: number;
  enemiesOnPath: number;
  skippedFights: number;
  fightIndices: number[];
}

/** Player bee-lines to the zone exit — fights only packs adjacent to the shortest path. */
export function simulateRushToExit(zone: ZoneLoad): RushToExitResult {
  if (!zone.exitDoor) {
    return {
      pathReachable: false,
      pathTiles: 0,
      fightsOnPath: 0,
      enemiesOnPath: 0,
      skippedFights: zone.encounters.length,
      fightIndices: [],
    };
  }
  const path = shortestPath(
    zone.map,
    zone.entry.x,
    zone.entry.y,
    zone.exitDoor.x,
    zone.exitDoor.y,
  );
  if (!path) {
    return {
      pathReachable: false,
      pathTiles: 0,
      fightsOnPath: 0,
      enemiesOnPath: 0,
      skippedFights: zone.encounters.length,
      fightIndices: [],
    };
  }
  const fightIndices: number[] = [];
  let enemiesOnPath = 0;
  zone.encounters.forEach((enc, i) => {
    const hit = path.some((p) =>
      enc.cells.some((c) => isCombatAdjacent(p.x, p.y, c.x, c.y)),
    );
    if (hit) {
      fightIndices.push(i);
      enemiesOnPath += enc.enemies.length;
    }
  });
  return {
    pathReachable: true,
    pathTiles: Math.max(0, path.length - 1),
    fightsOnPath: fightIndices.length,
    enemiesOnPath,
    skippedFights: zone.encounters.length - fightIndices.length,
    fightIndices,
  };
}

/** Shortest exit from a detour point (e.g. deepest fight on the rush corridor). */
export function simulateExitFromPoint(
  zone: ZoneLoad,
  from: { x: number; y: number },
): { pathTiles: number; pathReachable: boolean } {
  if (!zone.exitDoor) return { pathTiles: 0, pathReachable: false };
  const path = shortestPath(zone.map, from.x, from.y, zone.exitDoor.x, zone.exitDoor.y);
  if (!path) return { pathTiles: 0, pathReachable: false };
  return { pathTiles: Math.max(0, path.length - 1), pathReachable: true };
}

function nearestCellDist(
  D: number[],
  width: number,
  cells: { x: number; y: number }[],
): number {
  return Math.min(...cells.map((c) => D[c.y * width + c.x]));
}

function campfireDistances(map: GameMap, D: number[]): number[] {
  return map.propSpawns
    .filter((p) => p.type === 'campfire')
    .map((p) => D[p.y * map.width + p.x])
    .filter((d) => Number.isFinite(d))
    .sort((a, b) => a - b);
}

function nearestCampfireBefore(campDists: number[], encDist: number): number | null {
  let best: number | null = null;
  for (const d of campDists) {
    if (d <= encDist + 1) best = d;
    else break;
  }
  return best;
}

export function extractEncounters(map: GameMap, zone: string): Encounter[] {
  const spawns = map.enemySpawns.map((s, i) => ({
    id: `s${i}`,
    x: s.x,
    y: s.y,
    hp: 1,
    type: s.type,
  }));
  const D = bfsFrom(map, map.startX, map.startY);
  const campDists = campfireDistances(map, D);
  const claimed = new Set<string>();
  const encounters: Encounter[] = [];

  const byDist = [...spawns].sort(
    (a, b) => D[a.y * map.width + a.x] - D[b.y * map.width + b.x],
  );

  for (const seed of byDist) {
    if (claimed.has(seed.id)) continue;
    const pool = spawns.filter((s) => !claimed.has(s.id) || s.id === seed.id);
    const group = expandCombatCluster([seed], pool, FIGHT_CAP);
    if (!group.length) continue;
    for (const g of group) claimed.add(g.id);
    const types = group.map((g) => g.type);
    const cells = group.map((g) => ({ x: g.x, y: g.y }));
    const dist = nearestCellDist(
      D,
      map.width,
      cells,
    );
    encounters.push({
      enemies: types,
      cells,
      dist: Number.isFinite(dist) ? dist : 9999,
      zone,
      campfireDist: nearestCampfireBefore(campDists, Number.isFinite(dist) ? dist : 9999),
      walkFromPrev: 0,
      isBoss: types.some(
        (t) =>
          t === 'labyrinth-minotaur' ||
          t === 'crimson-sorcerer' ||
          t === 'golem' ||
          t === 'necromancer',
      ),
    });
  }
  encounters.sort((a, b) => a.dist - b.dist);
  for (let i = 0; i < encounters.length; i++) {
    const prev = i === 0 ? 0 : encounters[i - 1].dist;
    encounters[i].walkFromPrev = Math.max(0, encounters[i].dist - prev);
  }
  return encounters;
}

export function chestsByEncounter(
  map: GameMap,
  encounters: Encounter[],
): Map<number, ChestSite[]> {
  const out = new Map<number, ChestSite[]>();
  const chests = map.propSpawns.filter((p) => p.type === 'chest');
  for (const ch of chests) {
    let bestIdx = 0;
    let bestD = Infinity;
    encounters.forEach((e, i) => {
      for (const c of e.cells) {
        const d = (c.x - ch.x) ** 2 + (c.y - ch.y) ** 2;
        if (d < bestD) {
          bestD = d;
          bestIdx = i;
        }
      }
    });
    if (!out.has(bestIdx)) out.set(bestIdx, []);
    out.get(bestIdx)!.push({ x: ch.x, y: ch.y, tier: ch.lootTier ?? 'common' });
  }
  return out;
}

function applyEntry(map: GameMap, entry: { x: number; y: number } | null): {
  entry: { x: number; y: number };
  ok: boolean;
} {
  if (entry) {
    map.startX = entry.x;
    map.startY = entry.y;
  }
  const e = { x: map.startX, y: map.startY };
  return { entry: e, ok: isWalkable(map, e.x, e.y) };
}

function lastFightAnchor(enc: Encounter[]): { x: number; y: number } | null {
  if (!enc.length) return null;
  const cells = enc[enc.length - 1].cells;
  return cells[0] ?? null;
}

export function loadZone(spec: ZoneSpec): ZoneLoad {
  const map = readMapFile(spec.file);
  const { entry, ok } = applyEntry(map, spec.entry);
  const encounters = extractEncounters(map, spec.zone);
  const chests = chestsByEncounter(map, encounters);
  const D = bfsFrom(map, entry.x, entry.y);
  const campfires = map.propSpawns
    .filter((p) => p.type === 'campfire')
    .map((p) => ({
      x: p.x,
      y: p.y,
      dist: D[p.y * map.width + p.x],
    }))
    .filter((c) => Number.isFinite(c.dist))
    .sort((a, b) => a.dist - b.dist);

  let exitWalkFromLastFight = 0;
  const anchor = lastFightAnchor(encounters);
  if (anchor && spec.exitDoor) {
    exitWalkFromLastFight = bfsDist(
      map,
      anchor.x,
      anchor.y,
      spec.exitDoor.x,
      spec.exitDoor.y,
    );
  }

  return {
    zone: spec.zone,
    file: spec.file,
    map,
    entry,
    entryOk: ok,
    encounters,
    chests,
    campfires,
    exitDoor: spec.exitDoor,
    exitWalkFromLastFight,
  };
}

/** Walk tiles visiting fights in BFS order, using real path lengths (not Δdist heuristics). */
export function sumEncounterRouteWalk(zone: ZoneLoad): number {
  let total = 0;
  let px = zone.entry.x;
  let py = zone.entry.y;
  for (const e of zone.encounters) {
    const a = e.cells[0];
    if (!a) continue;
    total += bfsDist(zone.map, px, py, a.x, a.y);
    px = a.x;
    py = a.y;
  }
  if (zone.exitDoor) {
    total += bfsDist(zone.map, px, py, zone.exitDoor.x, zone.exitDoor.y);
  }
  return total;
}

/** Δdist model used by buildGoldCampaign (monotonic BFS from entry). */
export function sumDeltaWalk(zone: ZoneLoad): number {
  return zone.encounters.reduce((s, e) => s + e.walkFromPrev, 0) + zone.exitWalkFromLastFight;
}

const ENTRY_SPEC = {
  zone: 'entry',
  entry: null as { x: number; y: number } | null,
  exitDoor: { x: 31, y: 10 },
};

export function loadEntryVariant(file: 'm1-entry.txt' | 'm2-entry.txt'): ZoneLoad {
  return loadZone({ ...ENTRY_SPEC, file });
}

export function compareEntryVariants(): {
  v1: ZoneLoad;
  v2: ZoneLoad;
  rushV1: RushToExitResult;
  rushV2: RushToExitResult;
  delta: {
    routeWalkTiles: number;
    deltaWalkTiles: number;
    exitWalkFromLastFight: number;
    fightApproachTiles: number;
    rushPathTiles: number;
    rushFightsOnPath: number;
    rushSkippedFights: number;
  };
} {
  const v1 = loadEntryVariant('m1-entry.txt');
  const v2 = loadEntryVariant('m2-entry.txt');
  const v1Route = sumEncounterRouteWalk(v1);
  const v2Route = sumEncounterRouteWalk(v2);
  const v1Delta = sumDeltaWalk(v1);
  const v2Delta = sumDeltaWalk(v2);
  const rushV1 = simulateRushToExit(v1);
  const rushV2 = simulateRushToExit(v2);
  return {
    v1,
    v2,
    rushV1,
    rushV2,
    delta: {
      routeWalkTiles: v1Route - v2Route,
      deltaWalkTiles: v1Delta - v2Delta,
      exitWalkFromLastFight: v1.exitWalkFromLastFight - v2.exitWalkFromLastFight,
      fightApproachTiles:
        v1.encounters.reduce((s, e) => s + e.walkFromPrev, 0) -
        v2.encounters.reduce((s, e) => s + e.walkFromPrev, 0),
      rushPathTiles: rushV1.pathTiles - rushV2.pathTiles,
      rushFightsOnPath: rushV1.fightsOnPath - rushV2.fightsOnPath,
      rushSkippedFights: rushV2.skippedFights - rushV1.skippedFights,
    },
  };
}

/** Pit → garrison → bayun (key + camp) → Q → crimson entry. */
export function buildQuestReturn(zones: ZoneLoad[]): QuestReturnLeg[] {
  const by = Object.fromEntries(zones.map((z) => [z.zone, z])) as Record<
    string,
    ZoneLoad
  >;
  const mino = by.minotaur;
  const garr = by.garrison;
  const bayun = by.bayun;
  const legs: QuestReturnLeg[] = [];
  if (!mino || !garr || !bayun) return legs;

  const minoAnchor = lastFightAnchor(mino.encounters) ?? mino.entry;
  const toMinoDoor = bfsDist(mino.map, minoAnchor.x, minoAnchor.y, 0, 5);
  legs.push({
    label: 'минотавр → дверь гарнизона',
    zone: 'minotaur',
    tiles: toMinoDoor,
    portal: true,
  });

  // Arrive garrison at west door exit (36,15) → south door to bayun (19,36)
  const garrWalk = bfsDist(garr.map, 36, 15, 19, 36);
  legs.push({
    label: 'гарнизон: возврат к Баюну',
    zone: 'garrison',
    tiles: garrWalk,
    portal: true,
  });

  // Arrive bayun at (13,2) from garrison door → Q at (26,8), rest at camp if any
  const bayunCamp = bayun.campfires[0];
  const fromBayunEntry = { x: 13, y: 2 };
  let tiles = 0;
  if (bayunCamp) {
    const toCamp = bfsDist(bayun.map, fromBayunEntry.x, fromBayunEntry.y, bayunCamp.x, bayunCamp.y);
    const campToQ = bfsDist(bayun.map, bayunCamp.x, bayunCamp.y, 26, 8);
    tiles = toCamp + campToQ;
    legs.push({
      label: 'Баюн: костёр + ключ + Q-дверь',
      zone: 'bayun',
      tiles,
      campfire: { x: bayunCamp.x, y: bayunCamp.y },
      dialogueSec: 25,
      portal: true,
    });
  } else {
    tiles = bfsDist(bayun.map, fromBayunEntry.x, fromBayunEntry.y, 26, 8);
    legs.push({
      label: 'Баюн: ключ + Q-дверь',
      zone: 'bayun',
      tiles,
      dialogueSec: 25,
      portal: true,
    });
  }

  return legs;
}

/** Post-crimson return to Bayun for demo-win dialogue. */
export function buildOutroReturn(zones: ZoneLoad[]): QuestReturnLeg[] {
  const crimson = zones.find((z) => z.zone === 'crimson');
  const bayun = zones.find((z) => z.zone === 'bayun');
  if (!crimson || !bayun) return [];
  const anchor = lastFightAnchor(crimson.encounters) ?? crimson.entry;
  const toDoor = bfsDist(crimson.map, anchor.x, anchor.y, 8, 0);
  const bayunWalk = bfsDist(bayun.map, 25, 8, bayun.entry.x, bayun.entry.y);
  return [
    {
      label: 'crimson → Баюн (outro)',
      zone: 'crimson',
      tiles: toDoor + bayunWalk,
      portal: true,
      dialogueSec: 20,
    },
  ];
}

export function buildGoldCampaign(): GoldCampaign {
  const trustNotes: string[] = [];
  const zones = GOLD_ZONE_SPECS.map(loadZone);
  let routeTrusted = true;

  for (const z of zones) {
    if (!z.entryOk) {
      routeTrusted = false;
      trustNotes.push(`${z.zone}: entry (${z.entry.x},${z.entry.y}) не проходима`);
    }
    for (const e of z.encounters) {
      if (!Number.isFinite(e.dist) || e.dist >= 9999) {
        routeTrusted = false;
        trustNotes.push(`${z.zone}: энкаунтер недостижим от входа`);
        break;
      }
    }
  }

  const encounters: Encounter[] = [];
  const chests = new Map<number, ChestSite[]>();
  let portalHops = 0;
  let totalWalkTiles = 0;

  for (let zi = 0; zi < zones.length; zi++) {
    const z = zones[zi];
    // Crimson is entered via quest-return portal, not a simple previous→next hop.
    if (zi > 0 && z.zone !== 'crimson') portalHops += 1;

    const offset = encounters.length;
    z.encounters.forEach((e, i) => {
      const copy = { ...e, cells: e.cells.map((c) => ({ ...c })) };
      // First fight of a zone after a portal: walkFromPrev already = dist from entry.
      // Fold previous zone's exit→door walk into this leg (once — not also below).
      if (i === 0 && zi > 0 && z.zone !== 'crimson') {
        const prev = zones[zi - 1];
        copy.walkFromPrev += prev.exitWalkFromLastFight;
      }
      encounters.push(copy);
      totalWalkTiles += copy.walkFromPrev;
    });
    for (const [i, sites] of z.chests) {
      chests.set(offset + i, sites);
    }
    // Do NOT also add exitWalkFromLastFight here — already folded into next zone's
    // first walkFromPrev (minotaur→crimson covered by questReturn tiles).
  }

  const questReturn = buildQuestReturn(zones);
  const outro = buildOutroReturn(zones);
  const allReturn = [...questReturn, ...outro];
  let questReturnTiles = 0;
  for (const leg of allReturn) {
    questReturnTiles += leg.tiles;
    if (leg.portal) portalHops += 1;
  }
  totalWalkTiles += questReturnTiles;

  // Crimson first-fight walk is from Q entry — already in walkFromPrev; do not
  // also add minotaur exitWalk (quest return covers that).
  if (trustNotes.length === 0) {
    trustNotes.push('входы зон = door meta exits; walk = BFS; quest return смоделирован');
  }

  return {
    encounters,
    chests,
    zones,
    questReturn: allReturn,
    questReturnTiles,
    portalHops,
    totalWalkTiles,
    routeTrusted,
    trustNotes,
  };
}

export function buildSideCampaign(spec: ZoneSpec = SCALES_SPEC): {
  encounters: Encounter[];
  chests: Map<number, ChestSite[]>;
  zone: ZoneLoad;
  routeTrusted: boolean;
} {
  const zone = loadZone(spec);
  return {
    encounters: zone.encounters,
    chests: zone.chests,
    zone,
    routeTrusted: zone.entryOk && zone.encounters.every((e) => e.dist < 9999),
  };
}

export function theoreticalEconomy(
  encs: Encounter[],
  chests: Map<number, ChestSite[]>,
) {
  let xp = 0;
  const byZone: Record<string, number> = {};
  let expRations = 0;
  let expHp = 0;
  let expMana = 0;
  let expGold = 0;
  for (const e of encs) {
    byZone[e.zone] = byZone[e.zone] ?? 0;
    for (const t of e.enemies) {
      const d = ENEMIES[t];
      xp += d.xpReward;
      byZone[e.zone] += d.xpReward;
      expGold += (d.goldDrop[0] + d.goldDrop[1]) / 2;
      for (const row of d.lootTable ?? []) {
        if (row.itemId === 'rations') expRations += row.count * row.chance;
        if (row.itemId === 'potion-health') expHp += row.count * row.chance;
        if (row.itemId === 'potion-mana') expMana += row.count * row.chance;
      }
    }
  }
  let chestCount = 0;
  for (const sites of chests.values()) chestCount += sites.length;
  return { xp, byZone, expRations, expHp, expMana, expGold, chestCount };
}
