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

export const CHEST_LOOT_TABLES: ChestLoot[] = [
  { items: [{ itemId: 'sword', count: 1 }], gold: [10, 25] },
  { items: [{ itemId: 'axe', count: 1 }], gold: [15, 30] },
  {
    items: [
      { itemId: 'potion-health', count: 2 },
      { itemId: 'potion-mana', count: 1 },
      { itemId: 'rations', count: 3 },
    ],
    gold: [5, 12],
  },
];

export function rollChestLoot(): ChestLoot {
  const t = CHEST_LOOT_TABLES[Math.floor(Math.random() * CHEST_LOOT_TABLES.length)];
  const [min, max] = t.gold;
  return {
    items: t.items.map((i) => ({ ...i })),
    gold: [Math.floor(Math.random() * (max - min + 1)) + min, 0],
  };
}
