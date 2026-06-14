import type { ClassId } from './classes';

export type ItemType = 'weapon' | 'armor' | 'shield' | 'accessory' | 'consumable' | 'misc';
export type ItemId =
  | 'sword'
  | 'axe'
  | 'leather-armor'
  | 'iron-shield'
  | 'potion-health'
  | 'potion-mana'
  | 'rations';

export type EquipSlot = 'weapon' | 'armor' | 'shield' | 'accessory';

export interface ItemDef {
  id: ItemId;
  name: string;
  type: ItemType;
  slot?: EquipSlot;
  spritePath: string;
  description: string;
  weight?: number;
  weaponAttack?: number;
  weaponSpeed?: 'fast' | 'medium' | 'slow';
  armorDefense?: number;
  classes?: ClassId[];
  stackable?: boolean;
  consumeEffect?: { kind: 'heal-hp' | 'heal-mana'; amount: number };
}

export const ITEMS: Record<ItemId, ItemDef> = {
  sword: {
    id: 'sword',
    name: 'Меч',
    type: 'weapon',
    slot: 'weapon',
    spritePath: '/sprites/items/sword.png',
    description: 'Прямой клинок. Сбалансированный удар, средний урон.',
    weaponAttack: 3,
    weaponSpeed: 'medium',
    classes: ['knight', 'rogue'],
    weight: 3,
  },
  axe: {
    id: 'axe',
    name: 'Боевой топор',
    type: 'weapon',
    slot: 'weapon',
    spritePath: '/sprites/items/axe.png',
    description: 'Тяжёлый топор. Высокий урон, медленный замах.',
    weaponAttack: 5,
    weaponSpeed: 'slow',
    classes: ['knight'],
    weight: 5,
  },
  'leather-armor': {
    id: 'leather-armor',
    name: 'Кожаная броня',
    type: 'armor',
    slot: 'armor',
    spritePath: '/sprites/items/potion-mana.png',
    description: 'Лёгкая кожаная броня. Даёт базовую защиту любому бойцу.',
    armorDefense: 2,
    weight: 4,
  },
  'iron-shield': {
    id: 'iron-shield',
    name: 'Железный щит',
    type: 'shield',
    slot: 'shield',
    spritePath: '/sprites/items/scroll.png',
    description: 'Тяжёлый щит из кованого железа. Надёжная защита для воинов.',
    armorDefense: 3,
    classes: ['knight', 'cleric'],
    weight: 5,
  },
  'potion-health': {
    id: 'potion-health',
    name: 'Зелье здоровья',
    type: 'consumable',
    spritePath: '/sprites/items/potion-health.png',
    description: 'Восстанавливает 15 HP одному герою.',
    stackable: true,
    consumeEffect: { kind: 'heal-hp', amount: 15 },
    weight: 1,
  },
  'potion-mana': {
    id: 'potion-mana',
    name: 'Зелье маны',
    type: 'consumable',
    spritePath: '/sprites/items/potion-mana.png',
    description: 'Восстанавливает 10 маны одному герою.',
    stackable: true,
    consumeEffect: { kind: 'heal-mana', amount: 10 },
    weight: 1,
  },
  rations: {
    id: 'rations',
    name: 'Походный паёк',
    type: 'misc',
    spritePath: '/sprites/items/potion-health.png',
    description: 'Сушёное мясо и лепёшки. Понадобится в долгих переходах.',
    stackable: true,
    weight: 1,
  },
};

export interface InventoryStack {
  itemId: ItemId;
  count: number;
}
