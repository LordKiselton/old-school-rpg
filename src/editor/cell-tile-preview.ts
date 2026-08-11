/** Resolve game-style tile preview assets for a map-editor glyph. */

import { ENEMIES, type EnemyType } from '../data/enemies';
import { NPCS, type NpcId } from '../data/npcs';
import { PROPS } from '../data/props';
import { BIOMES, MAP_BIOMES, type MapId } from '../world/maps';
import type { WallDecalId } from '../world/map';

const ENEMY_GLYPH: Record<string, EnemyType> = {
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

const NPC_GLYPH: Record<string, NpcId> = {
  B: 'bayun',
};

const WALL_DECAL_GLYPH: Record<string, WallDecalId> = {
  '^': 'banner',
  '@': 'skull',
  '&': 'chains',
  '%': 'weapons',
  ':': 'shelf',
  '|': 'grille',
  '~': 'relief',
};

const CHEST_GLYPHS = new Set(['C', 'L', 'T', 'X']);

export interface CellTilePreview {
  floorUrl: string;
  wallUrl?: string;
  overlayUrl?: string;
  /** 0–1 height fraction for sprite anchor from bottom. */
  spriteFeet?: number;
  spriteScale?: number;
}

function biomeForMap(mapId: string) {
  const key = MAP_BIOMES[mapId as MapId] ?? 'stone';
  return BIOMES[key] ?? BIOMES.stone;
}

export function resolveCellTilePreview(glyph: string, mapId: string): CellTilePreview {
  const biome = biomeForMap(mapId);
  const base: CellTilePreview = { floorUrl: biome.floor };

  if (glyph === '.' || glyph === 'S') {
    return base;
  }

  if (glyph === '#' || glyph === 'H' || glyph === '_') {
    return { floorUrl: biome.floor, wallUrl: biome.wall };
  }

  if (glyph === '*') {
    return {
      floorUrl: biome.floor,
      wallUrl: biome.wallTorch ?? biome.wall,
    };
  }

  const decalId = WALL_DECAL_GLYPH[glyph];
  if (decalId && biome.wallDecals?.[decalId]) {
    return {
      floorUrl: biome.floor,
      wallUrl: biome.wall,
      overlayUrl: biome.wallDecals[decalId],
    };
  }

  if (glyph === 'D' || glyph === '=') {
    return {
      floorUrl: biome.floor,
      wallUrl: biome.wall,
      overlayUrl: biome.door,
    };
  }

  if (glyph === 'Q') {
    return {
      floorUrl: biome.floor,
      wallUrl: biome.wall,
      overlayUrl: biome.doorQuest ?? biome.door,
    };
  }

  if (glyph === '!') {
    return {
      floorUrl: biome.floor,
      wallUrl: biome.wall,
      overlayUrl: biome.wallDecals?.lever ?? PROPS.lever.spritePath,
    };
  }

  if (glyph === 'F') {
    return {
      ...base,
      overlayUrl: PROPS.campfire.spritePath,
      spriteScale: 0.85,
      spriteFeet: 0.12,
    };
  }

  if (CHEST_GLYPHS.has(glyph)) {
    return {
      ...base,
      overlayUrl: PROPS.chest.spritePath,
      spriteScale: PROPS.chest.spriteScale ?? 0.8,
      spriteFeet: 0.1,
    };
  }

  const enemyType = ENEMY_GLYPH[glyph];
  if (enemyType) {
    const def = ENEMIES[enemyType];
    return {
      ...base,
      overlayUrl: def.spritePaths.idle,
      spriteScale: def.spriteScale ?? 1,
      spriteFeet: 0.08,
    };
  }

  const npcType = NPC_GLYPH[glyph];
  if (npcType) {
    const def = NPCS[npcType];
    return {
      ...base,
      overlayUrl: def.sprite,
      spriteScale: 1,
      spriteFeet: 0.08,
    };
  }

  return base;
}
