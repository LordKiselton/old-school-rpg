import type { EnemyType } from '../data/enemies';
import type { PropType, ChestTier } from '../data/props';
import type { ItemId } from '../data/items';
import type { NpcId } from '../data/npcs';

/** Wall-decal twin ids (no light). Glyphs below / art/wall-decals.md. */
export type WallDecalId =
  | 'banner'
  | 'skull'
  | 'chains'
  | 'weapons'
  | 'shelf'
  | 'grille'
  /** Runtime swap for `grille` — scary red eyes (see grille-eyes.ts). */
  | 'grilleEyes'
  | 'relief'
  /** Wall-mounted lever overlay (alpha on stone). */
  | 'lever'
  /** Same plate as `lever`, handle down. */
  | 'leverOpen';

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

/** A passive world billboard used for scenery and the test-room bestiary.
 *  Unlike an enemy/NPC/prop it has no state, AI, interaction, or save data. */
export interface StaticSpriteSpawn {
  id: string;
  x: number;
  y: number;
  spritePath: string;
  /** Multiplier over the raycaster's one-world-unit billboard. */
  scale?: number;
  /** Height above the floor in world units (used by genuinely flying sprites). */
  zOffset?: number;
  /** Prevent walking through the display tile. */
  blocking?: boolean;
  /** Keep showroom sprites readable in dim dungeon lighting. */
  minBright?: number;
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
  staticSpriteSpawns: StaticSpriteSpawn[];
  /** Wall-tile indices (y*width+x) that carry a lit torch — rendered with the
   *  biome's torch wall texture and emitting light. */
  torchWalls: Set<number>;
  /** Wall-tile indices → decorative twin (no light). See art/wall-decals.md. */
  wallDecals: Map<number, WallDecalId>;
  /** Wall cells that are secret passages (glyph `_`) — may open to floor. */
  secretWalls: Set<number>;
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
  k: 'kobold-scavenger',
  z: 'snake-man',
  a: 'gargoyle',
  s: 'black-slime',
  e: 'flying-eye',
  t: 'cave-troll',
  b: 'black-knight',
  v: 'night-lady',
  m: 'labyrinth-minotaur',
  c: 'crimson-sorcerer',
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

/** Passive monster showroom in `m-test-room.txt`. Digits are deliberately
 *  test-map-only glyphs so production enemy parsing remains unchanged. */
const STATIC_SPRITE_GLYPHS: Record<
  string,
  Omit<StaticSpriteSpawn, 'x' | 'y'>
> = {
  '1': {
    id: 'showcase-kobold',
    spritePath: '/sprites/monsters/kobold-scavenger-idle.png',
    scale: 1.3,
    blocking: true,
    minBright: 0.78,
  },
  '2': {
    id: 'showcase-snake-man',
    spritePath: '/sprites/monsters/snake-man-idle.png',
    scale: 1.08,
    blocking: true,
    minBright: 0.78,
  },
  '3': {
    id: 'showcase-gargoyle',
    spritePath: '/sprites/monsters/gargoyle-idle.png',
    scale: 1.18,
    blocking: true,
    minBright: 0.78,
  },
  '4': {
    id: 'showcase-black-slime',
    spritePath: '/sprites/monsters/black-slime-idle.png',
    blocking: true,
    minBright: 0.78,
  },
  '5': {
    id: 'showcase-flying-eye',
    spritePath: '/sprites/monsters/flying-eye-idle.png',
    blocking: true,
    minBright: 0.78,
  },
  '6': {
    id: 'showcase-cave-troll',
    spritePath: '/sprites/monsters/cave-troll-idle.png',
    scale: 1.18,
    blocking: true,
    minBright: 0.78,
  },
  '7': {
    id: 'showcase-black-knight',
    spritePath: '/sprites/monsters/black-knight-idle.png',
    scale: 1.1,
    blocking: true,
    minBright: 0.78,
  },
  '8': {
    id: 'showcase-labyrinth-minotaur',
    spritePath: '/sprites/monsters/labyrinth-minotaur-idle.png',
    scale: 1.1,
    blocking: true,
    minBright: 0.78,
  },
  '9': {
    id: 'showcase-crimson-sorcerer',
    spritePath: '/sprites/monsters/crimson-sorcerer-idle.png',
    scale: 1.05,
    blocking: true,
    minBright: 0.78,
  },
};

/** Wall-decal glyphs (full wall twins, no light). Torch stays `*`. */
const WALL_DECAL_GLYPHS: Record<string, WallDecalId> = {
  '^': 'banner',
  '@': 'skull',
  '&': 'chains',
  '%': 'weapons',
  ':': 'shelf',
  '|': 'grille',
  '~': 'relief',
};

/** Door glyph variants. `D` = plain door (open on contact / map portal),
 *  `=` = locked door (silver key / pick / bash), `Q` = quest door (opens only
 *  with its unique key — here Bayun's key to the Crimson Hall). */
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
  const staticSpriteSpawns: StaticSpriteSpawn[] = [];
  const torchWalls = new Set<number>();
  const wallDecals = new Map<number, WallDecalId>();
  const secretWalls = new Set<number>();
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
      const staticSprite = STATIC_SPRITE_GLYPHS[ch];
      if (staticSprite) {
        tiles[i] = 'floor';
        staticSpriteSpawns.push({ ...staticSprite, x, y });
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
        case '!': // wall-mounted lever — stone wall + alpha overlay; prop for bump/click
          tiles[i] = 'wall';
          wallDecals.set(i, 'lever');
          propSpawns.push({ type: 'lever', x, y });
          break;
        case '_': // secret wall — opens via linked lever
          tiles[i] = 'wall';
          secretWalls.add(i);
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
        case '^':
        case '@':
        case '&':
        case '%':
        case ':':
        case '|':
        case '~': {
          tiles[i] = 'wall';
          wallDecals.set(i, WALL_DECAL_GLYPHS[ch]);
          break;
        }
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

  // Door cells default to height 1, which leaves a black void under a tall
  // ceiling (door art only covers the bottom storey). Raise each door to the
  // tallest neighbouring wall / room ceiling so the upper band draws as wall
  // and the door overlay still sits on the bottom unit.
  for (let i = 0; i < width * height; i++) {
    if (tiles[i] !== 'door') continue;
    const x = i % width;
    const y = (i / width) | 0;
    let h = wallHeights[i] ?? 1;
    const nb = [
      x > 0 ? i - 1 : -1,
      x < width - 1 ? i + 1 : -1,
      y > 0 ? i - width : -1,
      y < height - 1 ? i + width : -1,
    ];
    for (const ni of nb) {
      if (ni < 0) continue;
      if (tiles[ni] === 'wall') h = Math.max(h, wallHeights[ni] ?? 1);
      else h = Math.max(h, ceilingHeights[ni] ?? 1);
    }
    wallHeights[i] = h;
    ceilingHeights[i] = Math.max(ceilingHeights[i] ?? 1, h);
  }

  return {
    width,
    height,
    tiles,
    wallHeights,
    ceilingHeights,
    startX,
    startY,
    enemySpawns,
    npcSpawns,
    propSpawns,
    staticSpriteSpawns,
    torchWalls,
    wallDecals,
    secretWalls,
    questDoors,
  };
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
