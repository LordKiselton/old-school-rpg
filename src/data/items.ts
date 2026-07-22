import type { Attribute, ClassId } from './classes';
import { SPELLS, type SpellId } from './spells';
import type { DamageType, Resists } from '../combat/damage';
import { type Dice, avgDice } from '../combat/dice';

export type ItemType = 'weapon' | 'armor' | 'shield' | 'accessory' | 'consumable' | 'misc';

/** Loot rarity ladder. Authoring guide (stats are hand-set, NOT auto-budgeted):
 *  common — a plain base bonus; fine — base + 1 thematic bonus; rare — base + 2;
 *  unique — carries an `aspect` (build-defining trait). Rarity drives colour,
 *  price and drop-weight. (legendary — post-demo, deliberately omitted.) */
export type Rarity = 'common' | 'fine' | 'rare' | 'unique';

export const RARITY_LABEL: Record<Rarity, string> = {
  common: 'Обычный', fine: 'Добротный', rare: 'Редкий', unique: 'Уникальный',
};
export const RARITY_COLOR: Record<Rarity, string> = {
  common: '#cfc09a', fine: '#79c66b', rare: '#5aa9e6', unique: '#c77dff',
};

/** A status applied on a successful hit (interesting weapons / unique aspects).
 *  Mirrors the spell rider shape. NOTE: combat application is wired with item
 *  content (Этап 4) — the field is the authoring seam. */
export interface OnHitRider {
  status: 'poison' | 'stun';
  chance: number; // 0-1
  turns: number;
  power?: number; // poison damage per tick
}

/** Unique-item aspect id (a build-defining trait, e.g. vampirism). The aspect
 *  catalog + drop generator are designed in a dedicated session; this is the
 *  typed seam so `unique` items can already reference one. */
export type AspectId = string;

/** Spell-scroll item ids — one per spell, generated as `scroll-<spellId>`. */
export type ScrollId = `scroll-${SpellId}`;
export type ItemId =
  | 'sword'
  | 'dagger'
  | 'axe'
  | 'mace'
  | 'warhammer'
  | 'greatsword'
  | 'rapier'
  | 'kris-knife'
  | 'apprentice-staff'
  | 'oak-wand'
  | 'arcane-tome'
  | 'archmage-staff'
  | 'leather-armor'
  | 'chainmail'
  | 'plate-armor'
  | 'mage-robe'
  | 'iron-shield'
  | 'ring-of-might'
  | 'amulet-of-focus'
  | 'cloak-of-evasion'
  | 'amulet-of-vigor'
  | 'circlet-of-intellect'
  | 'pendant-of-faith'
  | 'potion-health'
  | 'potion-mana'
  | 'elixir-revive'
  | 'rations'
  | 'silver-key'
  | 'monster-door-key'
  | 'minotaur-horn'
  | ScrollId;

/** Concrete equipment slots on a character. */
export type EquipSlot = 'leftHand' | 'rightHand' | 'armor' | 'accessory';

/** What kind of slot an item needs. A 'hand' item can go in either hand
 *  (subject to grip / class rules); the concrete hand is chosen at equip. */
export type SlotKind = 'hand' | 'armor' | 'accessory';

/** Weapon / off-hand category — drives class restrictions and stat scaling. */
export type WeaponCategory =
  | 'martial'  // swords, axes — STR, warriors
  | 'blunt'    // maces — STR, warriors / clerics
  | 'finesse'  // daggers, rapiers — DEX, rogues
  | 'staff'    // 2H caster focus — casters
  | 'wand'     // 1H caster focus — casters
  | 'tome'     // off-hand caster focus — casters
  | 'shield';  // off-hand defence

/** How a hand item is held. 'light' = one-handed AND dual-wield eligible. */
export type Grip = 'one-hand' | 'light' | 'two-hand';

export interface ItemDef {
  id: ItemId;
  name: string;
  type: ItemType;
  slot?: SlotKind;
  spritePath: string;
  description: string;
  weight?: number;
  /** Weapon damage dice (XdY). Presence marks the item as a damage weapon. */
  damage?: Dice;
  weaponSpeed?: 'fast' | 'medium' | 'slow';
  /** Hand-item geometry & class gating. */
  grip?: Grip;
  category?: WeaponCategory;
  /** Bonus to spell power while equipped (caster focuses). */
  spellPower?: number;
  /** Which attribute scales this weapon's bonus damage. Defaults to the
   *  category default, then the wielder's class meleeStat. */
  scalingAttr?: Attribute;
  armorDefense?: number;
  /** Flat attribute bonuses granted while equipped (rings, enchanted gear). */
  attrBonus?: Partial<Record<Attribute, number>>;
  classes?: ClassId[];
  stackable?: boolean;
  consumeEffect?: { kind: 'heal-hp' | 'heal-mana' | 'revive'; amount: number };
  /** Physical damage sub-type this weapon deals (slashing/piercing/bludgeoning). */
  damageType?: DamageType;
  /** Resistances granted while equipped (armour / accessories). */
  resists?: Resists;
  /** Reading this scroll teaches the spell to an eligible caster (then it's
   *  consumed). Only a class listed on the spell can learn it. */
  teachesSpell?: SpellId;
  /** Loot rarity (default 'common'). Drives colour / price / drop-weight. */
  rarity?: Rarity;
  /** Explicit gold value override; otherwise derived (see `itemValue`). */
  value?: number;
  /** Status applied on a successful hit (interesting / unique weapons). */
  onHitRider?: OnHitRider;
  /** Unique-item aspect (rarity 'unique'). Catalog designed separately. */
  aspect?: AspectId;
}

/** Rough mechanical "power" of an item — feeds value & loot ranking. */
export function itemPower(def: ItemDef): number {
  let p = 0;
  if (def.damage) p += avgDice(def.damage) * 3;
  if (def.armorDefense) p += def.armorDefense * 4;
  if (def.spellPower) p += def.spellPower * 4;
  if (def.attrBonus) p += Object.values(def.attrBonus).reduce((a, b) => a + (b ?? 0), 0) * 3;
  if (def.resists) p += Object.values(def.resists).reduce((a, b) => a + (b ?? 0), 0) * 0.2;
  if (def.consumeEffect) p += def.consumeEffect.amount * 0.5;
  if (def.onHitRider) p += 6;
  if (def.aspect) p += 10;
  return p;
}

const RARITY_VALUE_MULT: Record<Rarity, number> = { common: 1, fine: 1.8, rare: 3, unique: 6 };

/** Gold buy-price of an item: explicit override, else power × rarity multiplier. */
export function itemValue(def: ItemDef): number {
  if (def.value != null) return def.value;
  const base = 4 + itemPower(def);
  return Math.max(1, Math.round(base * RARITY_VALUE_MULT[def.rarity ?? 'common']));
}

/** Fraction of buy-price a vendor pays when the party sells. */
export const SELL_FRACTION = 0.4;
export function sellValue(def: ItemDef): number {
  return Math.max(1, Math.floor(itemValue(def) * SELL_FRACTION));
}

/** Default scaling attribute for a weapon category. */
export function categoryScaling(cat: WeaponCategory): Attribute {
  switch (cat) {
    case 'finesse': return 'dex';
    case 'staff':
    case 'wand':
    case 'tome': return 'int';
    case 'martial':
    case 'blunt':
    case 'shield':
    default: return 'str';
  }
}

/** Default physical damage sub-type for a weapon category. Bladed = slashing,
 *  daggers/rapiers = piercing, maces/staves = bludgeoning. Off-hand foci
 *  (tome/shield) don't strike, so they have no type. */
export function categoryDamageType(cat: WeaponCategory | undefined): DamageType | undefined {
  switch (cat) {
    case 'martial': return 'slashing';
    case 'finesse': return 'piercing';
    case 'blunt':
    case 'staff':
    case 'wand': return 'bludgeoning';
    default: return undefined;
  }
}

const BASE_ITEMS = {
  sword: {
    id: 'sword',
    name: 'Меч',
    type: 'weapon',
    slot: 'hand',
    grip: 'one-hand',
    category: 'martial',
    spritePath: '/sprites/items/sword.png',
    description: 'Прямой клинок. Сбалансированный удар, средний урон. Масштабируется от Силы.',
    damage: { n: 1, d: 8 },
    weaponSpeed: 'medium',
    classes: ['knight', 'rogue'],
    weight: 3,
  },
  dagger: {
    id: 'dagger',
    name: 'Кинжал',
    type: 'weapon',
    slot: 'hand',
    grip: 'light',
    category: 'finesse',
    spritePath: '/sprites/items/sword.png',
    description: 'Лёгкий клинок. Масштабируется от Ловкости. Плут может носить два — две атаки за ход.',
    damage: { n: 1, d: 4 },
    weaponSpeed: 'fast',
    classes: ['rogue'],
    weight: 1,
  },
  axe: {
    id: 'axe',
    name: 'Боевой топор',
    type: 'weapon',
    slot: 'hand',
    grip: 'two-hand',
    category: 'martial',
    spritePath: '/sprites/items/axe.png',
    description: 'Тяжёлый двуручный топор. Высокий урон, занимает обе руки. Только воины.',
    damage: { n: 1, d: 12 },
    weaponSpeed: 'slow',
    classes: ['knight'],
    weight: 6,
  },
  mace: {
    id: 'mace',
    name: 'Булава',
    type: 'weapon',
    slot: 'hand',
    grip: 'one-hand',
    category: 'blunt',
    spritePath: '/sprites/items/axe.png',
    description: 'Одноручное дробящее оружие. Масштабируется от Силы. Для рыцарей и жрецов.',
    damage: { n: 1, d: 8 },
    weaponSpeed: 'medium',
    classes: ['knight', 'cleric'],
    weight: 4,
  },
  warhammer: {
    id: 'warhammer',
    name: 'Боевой молот',
    type: 'weapon',
    slot: 'hand',
    grip: 'two-hand',
    category: 'blunt',
    spritePath: '/sprites/items/axe.png',
    description: 'Тяжёлый двуручный молот. Сокрушительный урон, занимает обе руки. Только рыцари.',
    damage: { n: 2, d: 6 },
    weaponSpeed: 'slow',
    classes: ['knight'],
    weight: 8,
  },
  greatsword: {
    id: 'greatsword',
    name: 'Двуручный меч',
    type: 'weapon',
    slot: 'hand',
    grip: 'two-hand',
    category: 'martial',
    spritePath: '/sprites/items/sword.png',
    description: 'Массивный клинок в две руки. Высокий стабильный урон. Только рыцари.',
    damage: { n: 2, d: 6 },
    weaponSpeed: 'slow',
    classes: ['knight'],
    weight: 7,
  },
  rapier: {
    id: 'rapier',
    name: 'Рапира',
    type: 'weapon',
    slot: 'hand',
    grip: 'one-hand',
    category: 'finesse',
    spritePath: '/sprites/items/sword.png',
    description: 'Колющий клинок. Масштабируется от Ловкости. Сильнее кинжала, но не парный.',
    damage: { n: 1, d: 6 },
    weaponSpeed: 'fast',
    classes: ['rogue'],
    weight: 2,
  },
  'kris-knife': {
    id: 'kris-knife',
    name: 'Волнистый криж',
    type: 'weapon',
    slot: 'hand',
    grip: 'light',
    category: 'finesse',
    spritePath: '/sprites/items/sword.png',
    description: 'Острый лёгкий клинок. Парный — отличная вторая рука для плута.',
    damage: { n: 1, d: 4 },
    weaponSpeed: 'fast',
    classes: ['rogue'],
    weight: 1,
  },
  'apprentice-staff': {
    id: 'apprentice-staff',
    name: 'Посох ученика',
    type: 'weapon',
    slot: 'hand',
    grip: 'two-hand',
    category: 'staff',
    spellPower: 2,
    spritePath: '/sprites/items/scroll.png',
    description: 'Двуручный посох. +2 к силе заклинаний. Для магов и жрецов.',
    damage: { n: 1, d: 6 },
    classes: ['mage', 'cleric'],
    weight: 3,
  },
  'oak-wand': {
    id: 'oak-wand',
    name: 'Дубовый жезл',
    type: 'weapon',
    slot: 'hand',
    grip: 'one-hand',
    category: 'wand',
    spellPower: 1,
    spritePath: '/sprites/items/scroll.png',
    description: 'Одноручный жезл. +1 к силе заклинаний. Сочетается с книгой.',
    damage: { n: 1, d: 4 },
    classes: ['mage', 'cleric'],
    weight: 1,
  },
  'arcane-tome': {
    id: 'arcane-tome',
    name: 'Магическая книга',
    type: 'accessory',
    slot: 'hand',
    grip: 'one-hand',
    category: 'tome',
    spellPower: 2,
    armorDefense: 1,
    spritePath: '/sprites/items/scroll.png',
    description: 'Книга-фокусировка для второй руки. +2 к силе заклинаний, +1 защита.',
    classes: ['mage', 'cleric'],
    weight: 1,
  },
  'archmage-staff': {
    id: 'archmage-staff',
    name: 'Посох архимага',
    type: 'weapon',
    slot: 'hand',
    grip: 'two-hand',
    category: 'staff',
    spellPower: 4,
    spritePath: '/sprites/items/scroll.png',
    description: 'Двуручный посох высшего круга. +4 к силе заклинаний. Только маги.',
    damage: { n: 1, d: 8 },
    classes: ['mage'],
    weight: 3,
  },
  'leather-armor': {
    id: 'leather-armor',
    name: 'Кожаная броня',
    type: 'armor',
    slot: 'armor',
    spritePath: '/sprites/items/potion-mana.png',
    description: 'Лёгкая кожаная броня. Базовая защита для любого бойца.',
    armorDefense: 2,
    weight: 4,
  },
  chainmail: {
    id: 'chainmail',
    name: 'Кольчуга',
    type: 'armor',
    slot: 'armor',
    spritePath: '/sprites/items/potion-mana.png',
    description: 'Средняя кольчужная броня. Надёжная защита для рыцарей и жрецов.',
    armorDefense: 4,
    classes: ['knight', 'cleric'],
    weight: 8,
  },
  'plate-armor': {
    id: 'plate-armor',
    name: 'Латный доспех',
    type: 'armor',
    slot: 'armor',
    spritePath: '/sprites/items/potion-mana.png',
    description: 'Тяжёлая латная броня. Максимальная защита. Только рыцари.',
    armorDefense: 6,
    classes: ['knight'],
    weight: 14,
  },
  'mage-robe': {
    id: 'mage-robe',
    name: 'Мантия мага',
    type: 'armor',
    slot: 'armor',
    spellPower: 1,
    spritePath: '/sprites/items/potion-mana.png',
    description: 'Лёгкая мантия. Немного защиты и +1 к силе заклинаний. Маги и жрецы.',
    armorDefense: 1,
    classes: ['mage', 'cleric'],
    weight: 2,
  },
  'iron-shield': {
    id: 'iron-shield',
    name: 'Железный щит',
    type: 'shield',
    slot: 'hand',
    grip: 'one-hand',
    category: 'shield',
    spritePath: '/sprites/items/scroll.png',
    description: 'Тяжёлый щит из кованого железа. Носится в одной руке. Для рыцарей и жрецов.',
    armorDefense: 3,
    classes: ['knight', 'cleric'],
    weight: 5,
  },
  'ring-of-might': {
    id: 'ring-of-might',
    name: 'Кольцо мощи',
    type: 'accessory',
    slot: 'accessory',
    attrBonus: { str: 2 },
    spritePath: '/sprites/items/scroll.png',
    description: '+2 к Силе. Усиливает урон в ближнем бою.',
    weight: 0,
  },
  'amulet-of-focus': {
    id: 'amulet-of-focus',
    name: 'Амулет сосредоточения',
    type: 'accessory',
    slot: 'accessory',
    spellPower: 2,
    spritePath: '/sprites/items/scroll.png',
    description: '+2 к силе заклинаний. Для магов и жрецов.',
    classes: ['mage', 'cleric'],
    weight: 0,
  },
  'cloak-of-evasion': {
    id: 'cloak-of-evasion',
    name: 'Плащ уклонения',
    type: 'accessory',
    slot: 'accessory',
    attrBonus: { dex: 2 },
    spritePath: '/sprites/items/scroll.png',
    description: '+2 к Ловкости. Точность, уклонение и инициатива.',
    weight: 0,
  },
  'amulet-of-vigor': {
    id: 'amulet-of-vigor',
    name: 'Амулет стойкости',
    type: 'accessory',
    slot: 'accessory',
    attrBonus: { con: 2 },
    spritePath: '/sprites/items/scroll.png',
    description: '+2 к Выносливости. Больше HP и физического сопротивления.',
    weight: 0,
  },
  'circlet-of-intellect': {
    id: 'circlet-of-intellect',
    name: 'Венец интеллекта',
    type: 'accessory',
    slot: 'accessory',
    attrBonus: { int: 2 },
    spritePath: '/sprites/items/scroll.png',
    description: '+2 к Интеллекту. Больше маны и силы заклинаний мага.',
    classes: ['mage'],
    weight: 0,
  },
  'pendant-of-faith': {
    id: 'pendant-of-faith',
    name: 'Подвеска веры',
    type: 'accessory',
    slot: 'accessory',
    attrBonus: { faith: 2 },
    spritePath: '/sprites/items/scroll.png',
    description: '+2 к Вере. Больше маны и силы заклинаний жреца.',
    classes: ['cleric'],
    weight: 0,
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
  'elixir-revive': {
    id: 'elixir-revive',
    name: 'Эликсир воскрешения',
    type: 'consumable',
    spritePath: '/sprites/items/potion-health.png', // TODO: dedicated art
    description: 'Возвращает в строй героя без сознания с 20 HP. Не лечит здоровых — только воскрешает.',
    stackable: true,
    rarity: 'rare',
    consumeEffect: { kind: 'revive', amount: 20 },
    weight: 1,
  },
  rations: {
    id: 'rations',
    name: 'Походный паёк',
    type: 'consumable',
    spritePath: '/sprites/items/potion-health.png',
    description: 'Сушёное мясо и лепёшки. Нужны для привала у костра (восстановление + сохранение).',
    stackable: true,
    weight: 1,
  },
  // --- Keys (misc) ---
  // TODO: dedicated key art. Reusing item sprites as placeholders for now.
  'silver-key': {
    id: 'silver-key',
    name: 'Серебряный ключ',
    type: 'misc',
    spritePath: '/sprites/items/potion-mana.png',
    description: 'Универсальный ключ от запертых дверей подземелья. Расходуется при использовании.',
    stackable: true,
    weight: 0,
  },
  'monster-door-key': {
    id: 'monster-door-key',
    name: 'Ключ Баюна',
    type: 'misc',
    spritePath: '/sprites/items/axe.png',
    description: 'Тяжёлый ключ от Чертога Маски. Кот отдал его за рог минотавра.',
    stackable: false,
    weight: 0,
  },
  'minotaur-horn': {
    id: 'minotaur-horn',
    name: 'Рог минотавра',
    type: 'misc',
    spritePath: '/sprites/items/axe.png',
    description: 'Обломанный рог с бронзовыми кольцами. Баюн ждёт его в Приюте за стеной.',
    stackable: false,
    weight: 1,
  },
} satisfies Record<string, ItemDef>;

/** One spell scroll per spell — reading it teaches the spell to an eligible
 *  caster. Generated so the catalogue stays in sync with SPELLS. */
const SCROLL_ITEMS: Record<ScrollId, ItemDef> = Object.fromEntries(
  (Object.keys(SPELLS) as SpellId[]).map((spellId) => {
    const sp = SPELLS[spellId];
    const id = `scroll-${spellId}` as ScrollId;
    return [id, {
      id,
      name: `Свиток: ${sp.name}`,
      type: 'misc',
      spritePath: '/sprites/items/scroll.png',
      description: `Изучить «${sp.name}» (${sp.school === 'mage' ? 'маг' : 'жрец'}). ${sp.description}`,
      stackable: false,
      weight: 0,
      teachesSpell: spellId,
      classes: sp.classes,
    } satisfies ItemDef];
  }),
) as Record<ScrollId, ItemDef>;

export const ITEMS: Record<ItemId, ItemDef> = { ...BASE_ITEMS, ...SCROLL_ITEMS };

export interface InventoryStack {
  itemId: ItemId;
  count: number;
}
