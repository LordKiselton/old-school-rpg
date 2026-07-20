import type { EnemyType } from '../data/enemies';
import type { PropType, ChestTier } from '../data/props';
import type { ItemId } from '../data/items';
import type { NpcId } from '../data/npcs';

export type Tile = 'wall' | 'floor' | 'door';

export interface EnemySpawn {
  type: EnemyType;
  x: number;
  y: number;
}

export interface NpcSpawn {
  type: NpcId;
  x: number;
  y: number;
}

export interface PropSpawn {
  type: PropType;
  x: number;
  y: number;
  locked?: boolean;
  trapped?: boolean;
  lootTier?: ChestTier;
  doorLocked?: boolean;
  questDoor?: boolean;
  keyId?: ItemId;
}

export interface GameMap {
  width: number;
  height: number;
  tiles: Tile[];
  startX: number;
  startY: number;
  enemySpawns: EnemySpawn[];
  npcSpawns: NpcSpawn[];
  propSpawns: PropSpawn[];
  /** Wall-tile indices (y*width+x) that carry a lit torch — rendered with the
   *  biome's torch wall texture and emitting light. */
  torchWalls: Set<number>;
  /** Door-tile indices that are quest doors — rendered with the biome's
   *  `doorQuest` texture instead of the plain door. */
  questDoors: Set<number>;
  /** Per-tile wall height in tile-units, parallel to `tiles` (1 = normal,
   *  2 = a tall two-storey wall). Only meaningful on 'wall' tiles; floors/doors
   *  are always 1. The raycaster anchors the wall bottom to the floor line and
   *  extends it UPWARD by this factor — so tall walls read as grand vaulted
   *  halls and leave room for high features (windows, stained glass). */
  wallHeights: number[];
  /** Per-tile CEILING height — the height of the room each floor cell belongs
   *  to (= height of its nearest wall, via a multi-source BFS at load). The
   *  raycaster reads the player's cell to pick the ceiling height to draw and
   *  to clip walls against, so a low room never "sees through" its own ceiling
   *  into a taller room beyond a doorway. Wall cells hold their own height. */
  ceilingHeights: number[];
}

const ENEMY_GLYPHS: Record<string, EnemyType> = {
  K: 'skeleton',
  G: 'golem',
  N: 'necromancer',
  g: 'goblin',
  r: 'rat',
};

const NPC_GLYPHS: Record<string, NpcId> = {
  B: 'bayun',
};

const PROP_GLYPHS: Record<string, PropType> = {
  F: 'campfire',
  D: 'door',
};

/** Door glyph variants. `D` = plain door (open on contact / map portal),
 *  `=` = locked door (silver key / pick / bash), `Q` = quest door (opens only
 *  with its unique key — here the monster-door fang-key). */
const DOOR_VARIANTS: Record<
  string,
  { doorLocked?: boolean; questDoor?: boolean; keyId?: ItemId }
> = {
  '=': { doorLocked: true },
  Q: { questDoor: true, keyId: 'monster-door-key' },
};

/** Chest glyphs and their variant/tier. Effort maps to reward:
 *  C = plain (common), L = locked (fine), T = locked + trapped (fine),
 *  X = great hoard (boss reward, unlocked but you must earn your way in). */
const CHEST_VARIANTS: Record<
  string,
  { locked?: boolean; trapped?: boolean; lootTier: ChestTier }
> = {
  C: { lootTier: 'common' },
  L: { locked: true, lootTier: 'fine' },
  T: { locked: true, trapped: true, lootTier: 'fine' },
  X: { lootTier: 'great' },
};

export function loadMap(text: string): GameMap {
  const lines = text.split(/\r?\n/).filter((l) => l.length > 0);
  const height = lines.length;
  const width = Math.max(...lines.map((l) => l.length));
  const tiles: Tile[] = new Array(width * height).fill('wall');
  const wallHeights: number[] = new Array(width * height).fill(1);
  const enemySpawns: EnemySpawn[] = [];
  const npcSpawns: NpcSpawn[] = [];
  const propSpawns: PropSpawn[] = [];
  const torchWalls = new Set<number>();
  const questDoors = new Set<number>();
  let startX = 1;
  let startY = 1;
  for (let y = 0; y < height; y++) {
    const line = lines[y];
    for (let x = 0; x < line.length; x++) {
      const ch = line[x];
      const i = y * width + x;
      const enemyType = ENEMY_GLYPHS[ch];
      if (enemyType) {
        tiles[i] = 'floor';
        enemySpawns.push({ type: enemyType, x, y });
        continue;
      }
      const npcType = NPC_GLYPHS[ch];
      if (npcType) {
        tiles[i] = 'floor';
        npcSpawns.push({ type: npcType, x, y });
        continue;
      }
      const propType = PROP_GLYPHS[ch];
      if (propType) {
        // Door props live ON a door-tile (blocking, with door wall-texture).
        // Other props sit on a regular floor tile.
        tiles[i] = propType === 'door' ? 'door' : 'floor';
        propSpawns.push({ type: propType, x, y });
        continue;
      }
      const chestVariant = CHEST_VARIANTS[ch];
      if (chestVariant) {
        tiles[i] = 'floor';
        propSpawns.push({ type: 'chest', x, y, ...chestVariant });
        continue;
      }
      const doorVariant = DOOR_VARIANTS[ch];
      if (doorVariant) {
        tiles[i] = 'door';
        propSpawns.push({ type: 'door', x, y, ...doorVariant });
        if (doorVariant.questDoor) questDoors.add(i);
        continue;
      }
      switch (ch) {
        case '#':
          tiles[i] = 'wall';
          break;
        case 'H': // tall (two-storey) wall — drawn at height 2
          // LEVEL-DESIGN RULE: an enclosed space (room/corridor) is uniformly
          // one-tier (#) OR two-tier (H) — never mix heights of the walls that
          // BOUND a single space, or its "ceiling" reads inconsistently (the
          // engine can't see over walls; height is per-cell, not per-face).
          // Corollary 1: separate a 1-tier space from a 2-tier one by a divider
          // ≥2 cells thick (so each space borders its OWN wall cells), and put
          // the tier change at a doorway.
          // Corollary 2: frame a HIGH→LOW transition with `H` walls on both
          // sides of a NARROW doorway, so the ceiling "step" hides behind the
          // tall wall instead of poking out of a wide open exit.
          // See art/region-1-osada.md and memory level-design-tiers.
          tiles[i] = 'wall';
          wallHeights[i] = 2;
          break;
        case '*': // wall with a lit torch
          tiles[i] = 'wall';
          torchWalls.add(i);
          break;
        case '.':
        case '<':
        case '>':
          tiles[i] = 'floor';
          break;
        case '+':
        case "'":
          tiles[i] = 'door';
          break;
        case 'S':
          tiles[i] = 'floor';
          startX = x;
          startY = y;
          break;
      }
    }
  }
  // Ceiling height per cell = height of the nearest wall (multi-source BFS from
  // every wall cell, seeded with its own wall height, flooding through floors
  // and doors). By the level-design rule each room is uniform height, so every
  // floor cell ends up tagged with its room's ceiling height; cells near a
  // tier boundary take whichever side's wall is closer (the ≥2-thick divider
  // keeps each room's floors closest to their own walls).
  const ceilingHeights = new Array(width * height).fill(1);
  {
    const dist = new Array(width * height).fill(Infinity);
    const queue: number[] = [];
    for (let i = 0; i < width * height; i++) {
      if (tiles[i] === 'wall') {
        ceilingHeights[i] = wallHeights[i];
        dist[i] = 0;
        queue.push(i);
      }
    }
    for (let head = 0; head < queue.length; head++) {
      const i = queue[head];
      const x = i % width;
      const y = (i / width) | 0;
      const nd = dist[i] + 1;
      const h = ceilingHeights[i];
      const nb = [
        x > 0 ? i - 1 : -1,
        x < width - 1 ? i + 1 : -1,
        y > 0 ? i - width : -1,
        y < height - 1 ? i + width : -1,
      ];
      for (const ni of nb) {
        if (ni < 0 || tiles[ni] === 'wall') continue;
        if (dist[ni] > nd) {
          dist[ni] = nd;
          ceilingHeights[ni] = h;
          queue.push(ni);
        }
      }
    }
  }

  return { width, height, tiles, wallHeights, ceilingHeights, startX, startY, enemySpawns, npcSpawns, propSpawns, torchWalls, questDoors };
}

export function tileAt(map: GameMap, x: number, y: number): Tile {
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) return 'wall';
  return map.tiles[y * map.width + x];
}

export function isBlocking(t: Tile): boolean {
  // Doors block by default — interaction (open) is handled by tryMove
  // before this check returns. See engine/input.ts.
  return t === 'wall' || t === 'door';
}
