import type { ItemId } from './items';

export type EnemyType = 'skeleton' | 'golem' | 'necromancer' | 'goblin';
export type EnemyState = 'idle' | 'hit' | 'attack';

export interface LootEntry {
  itemId: ItemId;
  count: number;
  chance: number; // 0-1
}

export interface EnemyDef {
  type: EnemyType;
  name: string;
  hpMax: number;
  attack: number;
  defense: number;
  dex: number;
  /** Flat to-hit bonus, on top of DEX. Lets a slow, low-DEX bruiser still
   *  land blows reliably (so enemies feel threatening, not stormtrooper-y)
   *  without making it harder for heroes to hit IT (DEX governs both sides;
   *  accuracy only adds to the attack roll). */
  accuracy: number;
  /** Sight radius (tiles). Within this + line-of-sight the enemy aggros and
   *  starts hunting the party. */
  vision: number;
  /** Steps the enemy waits between moves (1 = every party step, 2 = every
   *  other → a slow, lumbering golem). */
  moveEvery: number;
  goldDrop: [number, number];
  xpReward: number;
  lootTable?: LootEntry[];
  spritePaths: Record<EnemyState, string>;
  /** A back-line caster: prefers to hang back, only taking a front slot when
   *  there aren't enough other enemies to fill the line. */
  backRank?: boolean;
}

export const ENEMIES: Record<EnemyType, EnemyDef> = {
  skeleton: {
    type: 'skeleton',
    name: 'Скелет',
    hpMax: 22,
    attack: 10,
    defense: 2,
    dex: 8,
    accuracy: 4,
    vision: 9,
    moveEvery: 1,
    goldDrop: [4, 10],
    xpReward: 11,
    lootTable: [
      { itemId: 'rations', count: 1, chance: 0.4 },
      { itemId: 'potion-health', count: 1, chance: 0.25 },
      { itemId: 'potion-mana', count: 1, chance: 0.12 },
      { itemId: 'dagger', count: 1, chance: 0.08 },
      { itemId: 'mace', count: 1, chance: 0.06 },
      { itemId: 'leather-armor', count: 1, chance: 0.05 },
      { itemId: 'oak-wand', count: 1, chance: 0.04 },
      { itemId: 'silver-key', count: 1, chance: 0.06 },
      { itemId: 'scroll-smite', count: 1, chance: 0.03 },
    ],
    spritePaths: {
      idle: '/sprites/skeleton-idle.png',
      hit: '/sprites/skeleton-hit.png',
      attack: '/sprites/skeleton-attack.png',
    },
  },
  golem: {
    type: 'golem',
    name: 'Железный Голем',
    hpMax: 135,
    attack: 18,
    defense: 7,
    dex: 8,
    accuracy: 5,
    vision: 10,
    moveEvery: 2,
    goldDrop: [40, 80],
    xpReward: 90,
    lootTable: [
      { itemId: 'potion-health', count: 2, chance: 0.6 },
      { itemId: 'iron-shield', count: 1, chance: 0.3 },
      { itemId: 'warhammer', count: 1, chance: 0.18 },
      { itemId: 'chainmail', count: 1, chance: 0.15 },
      { itemId: 'amulet-of-vigor', count: 1, chance: 0.12 },
      { itemId: 'archmage-staff', count: 1, chance: 0.08 },
      { itemId: 'scroll-disintegrate', count: 1, chance: 0.1 },
      { itemId: 'scroll-resurrection', count: 1, chance: 0.1 },
      // Guaranteed: the fang-key that opens the necromancer's quest door.
      { itemId: 'monster-door-key', count: 1, chance: 1 },
    ],
    spritePaths: {
      idle: '/sprites/golem-idle.png',
      hit: '/sprites/golem-hit.png',
      attack: '/sprites/golem-attack.png',
    },
  },
  necromancer: {
    type: 'necromancer',
    name: 'Некромант',
    hpMax: 52,
    attack: 11,
    defense: 3,
    dex: 12,
    accuracy: 5,
    vision: 9,
    moveEvery: 1,
    goldDrop: [18, 34],
    xpReward: 48,
    backRank: true,
    lootTable: [
      { itemId: 'potion-mana', count: 1, chance: 0.45 },
      { itemId: 'potion-health', count: 1, chance: 0.3 },
      { itemId: 'oak-wand', count: 1, chance: 0.12 },
      { itemId: 'scroll-venom-bolt', count: 1, chance: 0.18 },
      { itemId: 'silver-key', count: 1, chance: 0.08 },
    ],
    spritePaths: {
      idle: '/sprites/necromancer-idle.png',
      hit: '/sprites/necromancer-hit.png',
      attack: '/sprites/necromancer-attack.png',
    },
  },
  goblin: {
    type: 'goblin',
    name: 'Гоблин',
    hpMax: 18,
    attack: 8,
    defense: 1,
    dex: 16,        // high DEX → wins initiative and dodges a lot
    accuracy: 4,
    vision: 9,
    moveEvery: 1,
    goldDrop: [6, 16],
    xpReward: 16,
    lootTable: [
      { itemId: 'silver-key', count: 1, chance: 0.1 },
      { itemId: 'potion-health', count: 1, chance: 0.2 },
      { itemId: 'kris-knife', count: 1, chance: 0.1 },
    ],
    spritePaths: {
      idle: '/sprites/goblin-idle.png',
      hit: '/sprites/goblin-hit.png',
      attack: '/sprites/goblin-attack.png',
    },
  },
};

export function rollEnemyLoot(def: EnemyDef): { itemId: ItemId; count: number }[] {
  if (!def.lootTable) return [];
  const drops: { itemId: ItemId; count: number }[] = [];
  for (const entry of def.lootTable) {
    if (Math.random() < entry.chance) {
      drops.push({ itemId: entry.itemId, count: entry.count });
    }
  }
  return drops;
}
