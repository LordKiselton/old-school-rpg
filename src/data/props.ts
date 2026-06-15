import type { ItemId } from './items';

export type PropType = 'campfire' | 'chest' | 'door';

export interface PropDef {
  type: PropType;
  name: string;
  spritePath: string;
  spritePathOpen?: string;
  blocking: boolean;
  interactive: boolean;
}

export const PROPS: Record<PropType, PropDef> = {
  campfire: {
    type: 'campfire',
    name: 'Костёр',
    spritePath: '/sprites/props/campfire.png',
    blocking: false,
    interactive: true,
  },
  chest: {
    type: 'chest',
    name: 'Сундук',
    spritePath: '/sprites/props/chest-closed.png',
    spritePathOpen: '/sprites/props/chest-open.png',
    blocking: false,
    interactive: true,
  },
  door: {
    type: 'door',
    name: 'Деревянная дверь',
    spritePath: '/sprites/props/door-wood-closed.png',
    blocking: false,
    interactive: true,
  },
};

export interface ChestLoot {
  items: { itemId: ItemId; count: number }[];
  gold: [number, number];
}

/** Reward tier of a chest. Drives both gold and item quality, so the player's
 *  effort (fighting guards, picking a lock, disarming a trap, beating the
 *  boss) maps to a tangible payoff. */
export type ChestTier = 'common' | 'fine' | 'great';

/** Cheap, plentiful chests — supplies and entry-level gear. */
const COMMON_LOOT: ChestLoot[] = [
  { items: [{ itemId: 'leather-armor', count: 1 }], gold: [8, 18] },
  { items: [{ itemId: 'mace', count: 1 }], gold: [8, 18] },
  { items: [{ itemId: 'kris-knife', count: 1 }], gold: [8, 16] },
  { items: [{ itemId: 'oak-wand', count: 1 }], gold: [8, 16] },
  {
    items: [
      { itemId: 'potion-health', count: 2 },
      { itemId: 'rations', count: 2 },
    ],
    gold: [5, 12],
  },
  {
    items: [
      { itemId: 'silver-key', count: 1 },
      { itemId: 'potion-health', count: 1 },
    ],
    gold: [6, 14],
  },
];

/** Guarded / locked / trapped prizes — solid mid-tier gear, more gold. */
const FINE_LOOT: ChestLoot[] = [
  { items: [{ itemId: 'greatsword', count: 1 }], gold: [20, 38] },
  { items: [{ itemId: 'rapier', count: 1 }, { itemId: 'kris-knife', count: 1 }], gold: [18, 34] },
  { items: [{ itemId: 'apprentice-staff', count: 1 }, { itemId: 'arcane-tome', count: 1 }], gold: [18, 34] },
  { items: [{ itemId: 'chainmail', count: 1 }], gold: [24, 44] },
  { items: [{ itemId: 'ring-of-might', count: 1 }, { itemId: 'potion-health', count: 1 }], gold: [25, 45] },
  { items: [{ itemId: 'amulet-of-focus', count: 1 }, { itemId: 'potion-mana', count: 1 }], gold: [25, 45] },
  { items: [{ itemId: 'cloak-of-evasion', count: 1 }, { itemId: 'potion-health', count: 1 }], gold: [25, 45] },
  // Spell scrolls — let casters grow their repertoire mid-dungeon.
  { items: [{ itemId: 'scroll-lightning', count: 1 }, { itemId: 'silver-key', count: 1 }], gold: [20, 36] },
  { items: [{ itemId: 'scroll-frost-shard', count: 1 }, { itemId: 'potion-mana', count: 1 }], gold: [18, 34] },
  { items: [{ itemId: 'scroll-cure-wounds', count: 1 }, { itemId: 'potion-health', count: 1 }], gold: [18, 34] },
  { items: [{ itemId: 'scroll-shield-of-faith', count: 1 }, { itemId: 'silver-key', count: 1 }], gold: [20, 38] },
];

/** Boss-tier hoard — a guaranteed top item plus a heap of gold and supplies. */
const GREAT_LOOT: ChestLoot[] = [
  {
    items: [
      { itemId: 'plate-armor', count: 1 },
      { itemId: 'potion-health', count: 2 },
      { itemId: 'rations', count: 2 },
    ],
    gold: [60, 100],
  },
  {
    items: [
      { itemId: 'archmage-staff', count: 1 },
      { itemId: 'potion-mana', count: 2 },
      { itemId: 'rations', count: 2 },
    ],
    gold: [60, 100],
  },
  {
    items: [
      { itemId: 'warhammer', count: 1 },
      { itemId: 'amulet-of-vigor', count: 1 },
      { itemId: 'potion-health', count: 2 },
    ],
    gold: [60, 100],
  },
  {
    items: [
      { itemId: 'scroll-meteor', count: 1 },
      { itemId: 'scroll-greater-heal', count: 1 },
      { itemId: 'potion-mana', count: 2 },
    ],
    gold: [60, 100],
  },
];

const TIER_TABLES: Record<ChestTier, ChestLoot[]> = {
  common: COMMON_LOOT,
  fine: FINE_LOOT,
  great: GREAT_LOOT,
};

export function rollChestLoot(tier: ChestTier = 'common'): ChestLoot {
  const tables = TIER_TABLES[tier] ?? COMMON_LOOT;
  const t = tables[Math.floor(Math.random() * tables.length)];
  const [min, max] = t.gold;
  return {
    items: t.items.map((i) => ({ ...i })),
    gold: [Math.floor(Math.random() * (max - min + 1)) + min, 0],
  };
}
