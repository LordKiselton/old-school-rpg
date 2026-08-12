import type { Attribute, ClassId } from './classes';
import { SPELLS, isStarterSpell, type SpellId } from './spells';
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
  /* Arcane Steel: metal → emerald → sapphire → amethyst */
  common: '#c5cedd', fine: '#3ecf8e', rare: '#5eb0ff', unique: '#b58cff',
};

/** A status applied on a successful hit (interesting weapons / unique aspects).
 *  Applied in combat via `applyWeaponOnHit` when a hero lands a melee blow. */
export interface OnHitRider {
  status: 'poison' | 'stun';
  chance: number; // 0-1
  turns: number;
  power?: number; // poison damage per tick
}

/** Unique-item aspect id (a build-defining trait). */
export type AspectId = 'vampirism';

export const ASPECT_LABEL: Record<AspectId, { name: string; description: string }> = {
  vampirism: {
    name: 'Вампиризм',
    description: 'Удар восстанавливает HP (≈25% нанесённого урона, минимум 1).',
  },
};

/** Spell-scroll item ids — one per spell, generated as `scroll-<spellId>`. */
export type ScrollId = `scroll-${SpellId}`;
export type ItemId =
  | 'sword'
  | 'steel-sword'
  | 'dagger'
  | 'axe'
  | 'mace'
  | 'temple-mace'
  | 'warhammer'
  | 'greatsword'
  | 'rapier'
  | 'kris-knife'
  | 'apprentice-staff'
  | 'runed-staff'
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
  | 'potion-health-greater'
  | 'potion-mana-greater'
  | 'elixir-revive'
  | 'rations'
  | 'curio-antique-coin'
  | 'curio-carved-idol'
  | 'curio-silver-chalice'
  | 'curio-emerald-cluster'
  | 'curio-rune-tablet'
  | 'iron-flail'
  | 'brigandine'
  | 'crystal-wand'
  | 'silk-vestments'
  | 'shadow-dagger'
  | 'studded-leather'
  | 'sun-mace'
  | 'blessed-chain'
  | 'silver-key'
  | 'monster-door-key'
  | 'minotaur-horn'
  | 'gold'
  | 'serpent-fang'
  | 'bloodletter'
  | 'bone-crusher'
  | 'void-staff'
  | 'dawnbreaker'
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
  // ── Starter / common weapons ───────────────────────────────────────────
  sword: {
    id: 'sword',
    name: 'Меч',
    type: 'weapon',
    slot: 'hand',
    grip: 'one-hand',
    category: 'martial',
    rarity: 'common',
    spritePath: '/sprites/items/sword.png',
    description: 'Стартовый клинок рыцаря.',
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
    rarity: 'common',
    spritePath: '/sprites/items/dagger.png',
    description: 'Стартовый лёгкий клинок. Парный.',
    damage: { n: 1, d: 4 },
    weaponSpeed: 'fast',
    classes: ['rogue'],
    weight: 1,
  },
  mace: {
    id: 'mace',
    name: 'Булава',
    type: 'weapon',
    slot: 'hand',
    grip: 'one-hand',
    category: 'blunt',
    rarity: 'common',
    spritePath: '/sprites/items/mace.png',
    description: 'Стартовое дробящее оружие.',
    damage: { n: 1, d: 8 },
    weaponSpeed: 'medium',
    classes: ['knight', 'cleric'],
    weight: 4,
  },
  'apprentice-staff': {
    id: 'apprentice-staff',
    name: 'Посох ученика',
    type: 'weapon',
    slot: 'hand',
    grip: 'two-hand',
    category: 'staff',
    rarity: 'common',
    spellPower: 2,
    spritePath: '/sprites/items/apprentice-staff.png',
    description: 'Стартовый посох. +2 к силе заклинаний.',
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
    rarity: 'common',
    spellPower: 1,
    spritePath: '/sprites/items/oak-wand.png',
    description: 'Лёгкий жезл. +1 к силе заклинаний. Сочетается с книгой.',
    damage: { n: 1, d: 4 },
    classes: ['mage', 'cleric'],
    weight: 1,
  },

  // ── Fine upgrades (strictly better than starter of the same niche) ─────
  'steel-sword': {
    id: 'steel-sword',
    name: 'Стальной меч',
    type: 'weapon',
    slot: 'hand',
    grip: 'one-hand',
    category: 'martial',
    rarity: 'fine',
    spritePath: '/sprites/items/sword.png',
    description: 'Закалённый клинок.',
    damage: { n: 1, d: 10 },
    weaponSpeed: 'medium',
    classes: ['knight', 'rogue'],
    weight: 3,
  },
  'kris-knife': {
    id: 'kris-knife',
    name: 'Волнистый криж',
    type: 'weapon',
    slot: 'hand',
    grip: 'light',
    category: 'finesse',
    rarity: 'fine',
    spritePath: '/sprites/items/kris-knife.png',
    description: '30% шанс отравить на 2 хода (2 урона/ход). Парный.',
    damage: { n: 1, d: 6 },
    weaponSpeed: 'fast',
    classes: ['rogue'],
    onHitRider: { status: 'poison', chance: 0.3, turns: 2, power: 2 },
    weight: 1,
  },
  rapier: {
    id: 'rapier',
    name: 'Рапира',
    type: 'weapon',
    slot: 'hand',
    grip: 'one-hand',
    category: 'finesse',
    rarity: 'fine',
    spritePath: '/sprites/items/rapier.png',
    description: 'Колющий. Не парная.',
    damage: { n: 1, d: 8 },
    weaponSpeed: 'fast',
    classes: ['rogue'],
    weight: 2,
  },
  'temple-mace': {
    id: 'temple-mace',
    name: 'Храмовая булава',
    type: 'weapon',
    slot: 'hand',
    grip: 'one-hand',
    category: 'blunt',
    rarity: 'fine',
    spritePath: '/sprites/items/mace.png',
    description: 'Освящённая булава. +1 к силе заклинаний.',
    damage: { n: 1, d: 10 },
    spellPower: 1,
    weaponSpeed: 'medium',
    classes: ['knight', 'cleric'],
    weight: 4,
  },
  axe: {
    id: 'axe',
    name: 'Боевой топор',
    type: 'weapon',
    slot: 'hand',
    grip: 'two-hand',
    category: 'martial',
    rarity: 'fine',
    spritePath: '/sprites/items/axe.png',
    description: 'Двуручный.',
    damage: { n: 1, d: 12 },
    weaponSpeed: 'slow',
    classes: ['knight'],
    weight: 6,
  },
  greatsword: {
    id: 'greatsword',
    name: 'Двуручный меч',
    type: 'weapon',
    slot: 'hand',
    grip: 'two-hand',
    category: 'martial',
    rarity: 'fine',
    attrBonus: { str: 1 },
    spritePath: '/sprites/items/greatsword.png',
    description: 'Двуручный. +1 к Силе.',
    damage: { n: 2, d: 6 },
    weaponSpeed: 'slow',
    classes: ['knight'],
    weight: 7,
  },
  'runed-staff': {
    id: 'runed-staff',
    name: 'Рунный посох',
    type: 'weapon',
    slot: 'hand',
    grip: 'two-hand',
    category: 'staff',
    rarity: 'fine',
    spellPower: 3,
    spritePath: '/sprites/items/apprentice-staff.png',
    description: 'Посох. +3 к силе заклинаний.',
    damage: { n: 1, d: 6 },
    classes: ['mage', 'cleric'],
    weight: 3,
  },
  'arcane-tome': {
    id: 'arcane-tome',
    name: 'Магическая книга',
    type: 'accessory',
    slot: 'hand',
    grip: 'one-hand',
    category: 'tome',
    rarity: 'fine',
    spellPower: 2,
    armorDefense: 1,
    spritePath: '/sprites/items/arcane-tome.png',
    description: 'Вторая рука заклинателя: +2 сила закл., +1 защита.',
    classes: ['mage', 'cleric'],
    weight: 1,
  },

  // ── Rare mid/late ──────────────────────────────────────────────────────
  warhammer: {
    id: 'warhammer',
    name: 'Боевой молот',
    type: 'weapon',
    slot: 'hand',
    grip: 'two-hand',
    category: 'blunt',
    rarity: 'rare',
    spritePath: '/sprites/items/warhammer.png',
    description: '25% шанс оглушить на 1 ход.',
    damage: { n: 2, d: 6 },
    weaponSpeed: 'slow',
    classes: ['knight'],
    onHitRider: { status: 'stun', chance: 0.25, turns: 1 },
    weight: 8,
  },
  'archmage-staff': {
    id: 'archmage-staff',
    name: 'Посох архимага',
    type: 'weapon',
    slot: 'hand',
    grip: 'two-hand',
    category: 'staff',
    rarity: 'rare',
    spellPower: 4,
    attrBonus: { int: 1 },
    spritePath: '/sprites/items/archmage-staff.png',
    description: 'Только для мага. +4 сила закл. и +1 Интеллект.',
    damage: { n: 1, d: 8 },
    classes: ['mage'],
    weight: 3,
  },
  chainmail: {
    id: 'chainmail',
    name: 'Кольчуга',
    type: 'armor',
    slot: 'armor',
    rarity: 'fine',
    spritePath: '/sprites/items/chainmail.png',
    description: 'Улучшенная защита. +4 защита.',
    armorDefense: 4,
    classes: ['knight', 'cleric'],
    weight: 8,
  },
  'plate-armor': {
    id: 'plate-armor',
    name: 'Латный доспех',
    type: 'armor',
    slot: 'armor',
    rarity: 'rare',
    spritePath: '/sprites/items/plate-armor.png',
    description: 'Лучшая защита. +6 защита.',
    armorDefense: 6,
    classes: ['knight'],
    weight: 14,
  },
  'iron-shield': {
    id: 'iron-shield',
    name: 'Железный щит',
    type: 'shield',
    slot: 'hand',
    grip: 'one-hand',
    category: 'shield',
    rarity: 'fine',
    spritePath: '/sprites/items/iron-shield.png',
    description: 'Щит. +3 защита.',
    armorDefense: 3,
    classes: ['knight', 'cleric'],
    weight: 5,
  },

  // ── Armor starters ─────────────────────────────────────────────────────
  'leather-armor': {
    id: 'leather-armor',
    name: 'Кожаная броня',
    type: 'armor',
    slot: 'armor',
    rarity: 'common',
    spritePath: '/sprites/items/leather-armor.png',
    description: 'Стартовая броня. +2 защита.',
    armorDefense: 2,
    weight: 4,
  },
  'mage-robe': {
    id: 'mage-robe',
    name: 'Мантия мага',
    type: 'armor',
    slot: 'armor',
    rarity: 'common',
    spellPower: 1,
    spritePath: '/sprites/items/mage-robe.png',
    description: 'Стартовая мантия. +1 защита и +1 сила закл.',
    armorDefense: 1,
    classes: ['mage', 'cleric'],
    weight: 2,
  },

  // ── Fine class gear (loot / shop) ──────────────────────────────────────
  'iron-flail': {
    id: 'iron-flail',
    name: 'Железный цеп',
    type: 'weapon',
    slot: 'hand',
    grip: 'one-hand',
    category: 'blunt',
    rarity: 'fine',
    spritePath: '/sprites/items/iron-flail.png',
    description: '20% шанс оглушить на 1 ход.',
    damage: { n: 1, d: 10 },
    weaponSpeed: 'medium',
    classes: ['knight'],
    onHitRider: { status: 'stun', chance: 0.2, turns: 1 },
    weight: 4,
  },
  brigandine: {
    id: 'brigandine',
    name: 'Бригантина',
    type: 'armor',
    slot: 'armor',
    rarity: 'fine',
    spritePath: '/sprites/items/brigandine.png',
    description: 'Дает сопротивление режущему урону. +5 защита.',
    armorDefense: 5,
    resists: { slashing: 50 },
    classes: ['knight'],
    weight: 10,
  },
  'crystal-wand': {
    id: 'crystal-wand',
    name: 'Кристальный жезл',
    type: 'weapon',
    slot: 'hand',
    grip: 'one-hand',
    category: 'wand',
    rarity: 'fine',
    spellPower: 2,
    attrBonus: { int: 1 },
    spritePath: '/sprites/items/crystal-wand.png',
    description: 'Только для мага. +2 сила закл. и +1 Интеллект.',
    damage: { n: 1, d: 4 },
    classes: ['mage', 'cleric'],
    weight: 1,
  },
  'silk-vestments': {
    id: 'silk-vestments',
    name: 'Шёлковые облачения',
    type: 'armor',
    slot: 'armor',
    rarity: 'fine',
    spellPower: 2,
    spritePath: '/sprites/items/silk-vestments.png',
    description: 'Дает сопротивление тьме. +3 защита, +2 сила закл.',
    armorDefense: 3,
    resists: { dark: 50 },
    classes: ['mage'],
    weight: 2,
  },
  'shadow-dagger': {
    id: 'shadow-dagger',
    name: 'Теневой кинжал',
    type: 'weapon',
    slot: 'hand',
    grip: 'light',
    category: 'finesse',
    rarity: 'fine',
    spritePath: '/sprites/items/shadow-dagger.png',
    description: 'Парный. 25% шанс отравить на 2 хода (2 урона/ход).',
    damage: { n: 1, d: 5 },
    weaponSpeed: 'fast',
    classes: ['rogue'],
    onHitRider: { status: 'poison', chance: 0.25, turns: 2, power: 2 },
    weight: 1,
  },
  'studded-leather': {
    id: 'studded-leather',
    name: 'Клёпаная кожа',
    type: 'armor',
    slot: 'armor',
    rarity: 'fine',
    spritePath: '/sprites/items/studded-leather.png',
    description: 'Удобная. +3 защита и +1 Ловкость.',
    armorDefense: 3,
    attrBonus: { dex: 1 },
    classes: ['rogue'],
    weight: 5,
  },
  'sun-mace': {
    id: 'sun-mace',
    name: 'Солнечная булава',
    type: 'weapon',
    slot: 'hand',
    grip: 'one-hand',
    category: 'blunt',
    rarity: 'fine',
    spellPower: 1,
    spritePath: '/sprites/items/sun-mace.png',
    description: 'Дробящее. +1 сила закл. 15% шанс оглушения.',
    weaponSpeed: 'medium',
    classes: ['cleric'],
    onHitRider: { status: 'stun', chance: 0.15, turns: 1 },
    weight: 4,
  },
  'blessed-chain': {
    id: 'blessed-chain',
    name: 'Благословенная кольчуга',
    type: 'armor',
    slot: 'armor',
    rarity: 'fine',
    spritePath: '/sprites/items/blessed-chain.png',
    description: 'Для жреца. +4 защита. Сопр. тьме.',
    armorDefense: 4,
    resists: { dark: 50 },
    classes: ['cleric'],
    weight: 8,
  },

  // ── Accessories (fine attr sticks) ─────────────────────────────────────
  'ring-of-might': {
    id: 'ring-of-might',
    name: 'Кольцо мощи',
    type: 'accessory',
    slot: 'accessory',
    rarity: 'fine',
    attrBonus: { str: 2 },
    spritePath: '/sprites/items/ring-of-might.png',
    description: '+2 Сила. Заметный прирост урона вблизи.',
    weight: 0,
  },
  'amulet-of-focus': {
    id: 'amulet-of-focus',
    name: 'Амулет сосредоточения',
    type: 'accessory',
    slot: 'accessory',
    rarity: 'fine',
    spellPower: 2,
    spritePath: '/sprites/items/amulet-of-focus.png',
    description: '+2 сила заклинаний.',
    classes: ['mage', 'cleric'],
    weight: 0,
  },
  'cloak-of-evasion': {
    id: 'cloak-of-evasion',
    name: 'Плащ уклонения',
    type: 'accessory',
    slot: 'accessory',
    rarity: 'fine',
    attrBonus: { dex: 2 },
    spritePath: '/sprites/items/cloak-of-evasion.png',
    description: '+2 Ловкость. Точность, уклонение, инициатива.',
    weight: 0,
  },
  'amulet-of-vigor': {
    id: 'amulet-of-vigor',
    name: 'Амулет стойкости',
    type: 'accessory',
    slot: 'accessory',
    rarity: 'fine',
    attrBonus: { con: 2 },
    spritePath: '/sprites/items/amulet-of-vigor.png',
    description: '+2 Выносливость. Больше HP и физ. стойкости.',
    weight: 0,
  },
  'circlet-of-intellect': {
    id: 'circlet-of-intellect',
    name: 'Венец интеллекта',
    type: 'accessory',
    slot: 'accessory',
    rarity: 'fine',
    attrBonus: { int: 2 },
    spritePath: '/sprites/items/circlet-of-intellect.png',
    description: '+2 Интеллект. Мана и сила закл. мага.',
    classes: ['mage'],
    weight: 0,
  },
  'pendant-of-faith': {
    id: 'pendant-of-faith',
    name: 'Подвеска веры',
    type: 'accessory',
    slot: 'accessory',
    rarity: 'fine',
    attrBonus: { faith: 2 },
    spritePath: '/sprites/items/pendant-of-faith.png',
    description: '+2 Вера. Мана и сила закл. жреца.',
    classes: ['cleric'],
    weight: 0,
  },

  // ── Uniques (demo toys) ────────────────────────────────────────────────
  'serpent-fang': {
    id: 'serpent-fang',
    name: 'Змеиный клык',
    type: 'weapon',
    slot: 'hand',
    grip: 'light',
    category: 'finesse',
    rarity: 'unique',
    spritePath: '/sprites/items/kris-knife.png',
    description: 'Парный. 45% шанс отравить (3 хода, 3 урона/ход).',
    damage: { n: 1, d: 6 },
    weaponSpeed: 'fast',
    classes: ['rogue'],
    onHitRider: { status: 'poison', chance: 0.45, turns: 3, power: 3 },
    weight: 1,
  },
  bloodletter: {
    id: 'bloodletter',
    name: 'Кровопийца',
    type: 'weapon',
    slot: 'hand',
    grip: 'one-hand',
    category: 'martial',
    rarity: 'unique',
    aspect: 'vampirism',
    spritePath: '/sprites/items/sword.png',
    description: '1d10. Вампиризм: удар лечит ≈25% урона.',
    damage: { n: 1, d: 10 },
    weaponSpeed: 'medium',
    classes: ['knight', 'rogue'],
    weight: 3,
  },
  'bone-crusher': {
    id: 'bone-crusher',
    name: 'Костолом',
    type: 'weapon',
    slot: 'hand',
    grip: 'two-hand',
    category: 'blunt',
    rarity: 'unique',
    attrBonus: { str: 1 },
    spritePath: '/sprites/items/warhammer.png',
    description: 'Дробящее. +1 Сила. 35% шанс оглушить на 1 ход.',
    damage: { n: 2, d: 8 },
    weaponSpeed: 'slow',
    classes: ['knight'],
    onHitRider: { status: 'stun', chance: 0.35, turns: 1 },
    weight: 9,
  },
  'void-staff': {
    id: 'void-staff',
    name: 'Посох пустоты',
    type: 'weapon',
    slot: 'hand',
    grip: 'two-hand',
    category: 'staff',
    rarity: 'unique',
    spellPower: 5,
    attrBonus: { int: 2 },
    spritePath: '/sprites/items/archmage-staff.png',
    description: 'Только для мага. +5 сила закл. и +2 Интеллект.',
    damage: { n: 1, d: 8 },
    classes: ['mage'],
    weight: 3,
  },
  dawnbreaker: {
    id: 'dawnbreaker',
    name: 'Рассветный удар',
    type: 'weapon',
    slot: 'hand',
    grip: 'one-hand',
    category: 'blunt',
    rarity: 'unique',
    spellPower: 2,
    attrBonus: { faith: 1 },
    spritePath: '/sprites/items/mace.png',
    description: 'Дробящее. +2 сила закл., +1 Вера. 20% шанс оглушить.',
    damage: { n: 1, d: 10 },
    weaponSpeed: 'medium',
    classes: ['cleric'],
    onHitRider: { status: 'stun', chance: 0.2, turns: 1 },
    weight: 4,
  },

  // ── Consumables / quest / currency ─────────────────────────────────────
  'potion-health': {
    id: 'potion-health',
    name: 'Зелье здоровья',
    type: 'consumable',
    rarity: 'common',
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
    rarity: 'common',
    spritePath: '/sprites/items/potion-mana.png',
    description: 'Восстанавливает 10 маны одному герою.',
    stackable: true,
    consumeEffect: { kind: 'heal-mana', amount: 10 },
    weight: 1,
  },
  'potion-health-greater': {
    id: 'potion-health-greater',
    name: 'Большое зелье здоровья',
    type: 'consumable',
    rarity: 'fine',
    spritePath: '/sprites/items/potion-health-greater.png',
    description: 'Восстанавливает 30 HP одному герою.',
    stackable: true,
    consumeEffect: { kind: 'heal-hp', amount: 30 },
    weight: 1,
  },
  'potion-mana-greater': {
    id: 'potion-mana-greater',
    name: 'Большое зелье маны',
    type: 'consumable',
    rarity: 'fine',
    spritePath: '/sprites/items/potion-mana-greater.png',
    description: 'Восстанавливает 20 маны одному герою.',
    stackable: true,
    consumeEffect: { kind: 'heal-mana', amount: 20 },
    weight: 1,
  },
  'elixir-revive': {
    id: 'elixir-revive',
    name: 'Эликсир воскрешения',
    type: 'consumable',
    spritePath: '/sprites/items/elixir-revive.png',
    description: 'Возвращает в строй героя без сознания с 20 HP.',
    stackable: true,
    rarity: 'rare',
    consumeEffect: { kind: 'revive', amount: 20 },
    weight: 1,
  },
  rations: {
    id: 'rations',
    name: 'Походный паёк',
    type: 'consumable',
    rarity: 'common',
    spritePath: '/sprites/items/rations.png',
    description: 'Нужны для привала у костра (восстановление + сохранение).',
    stackable: true,
    weight: 1,
  },
  'silver-key': {
    id: 'silver-key',
    name: 'Серебряный ключ',
    type: 'misc',
    rarity: 'common',
    spritePath: '/sprites/items/silver-key.png',
    description: 'Ключ от запертых дверей. Расходуется.',
    stackable: true,
    weight: 0,
  },
  'curio-antique-coin': {
    id: 'curio-antique-coin',
    name: 'Античная монета',
    type: 'misc',
    rarity: 'common',
    spritePath: '/sprites/items/curio-antique-coin.png',
    description: 'Редкая чеканка. Баюн оценит.',
    stackable: true,
    value: 48,
    weight: 0,
  },
  'curio-carved-idol': {
    id: 'curio-carved-idol',
    name: 'Резной идол',
    type: 'misc',
    rarity: 'common',
    spritePath: '/sprites/items/curio-carved-idol.png',
    description: 'Древний тотем. Может иметь ценность для коллекционера.',
    stackable: true,
    value: 58,
    weight: 1,
  },
  'curio-silver-chalice': {
    id: 'curio-silver-chalice',
    name: 'Серебряный кубок',
    type: 'misc',
    rarity: 'fine',
    spritePath: '/sprites/items/curio-silver-chalice.png',
    description: 'Потёртый ритуальный кубок. Может продать коту?',
    stackable: true,
    value: 72,
    weight: 1,
  },
  'curio-emerald-cluster': {
    id: 'curio-emerald-cluster',
    name: 'Изумруды',
    type: 'misc',
    rarity: 'fine',
    spritePath: '/sprites/items/curio-emerald-cluster.png',
    description: 'Заманчиво блестят.',
    stackable: true,
    value: 88,
    weight: 0,
  },
  'curio-rune-tablet': {
    id: 'curio-rune-tablet',
    name: 'Руническая табличка',
    type: 'misc',
    rarity: 'common',
    spritePath: '/sprites/items/curio-rune-tablet.png',
    description: 'Обломок с нечитаемыми знаками. Кот любит такие.',
    stackable: true,
    value: 62,
    weight: 1,
  },
  'monster-door-key': {
    id: 'monster-door-key',
    name: 'Ключ Баюна',
    type: 'misc',
    rarity: 'rare',
    spritePath: '/sprites/items/monster-door-key.png',
    description: 'Ключ от Чертога Колдуна. Награда за рог минотавра.',
    stackable: false,
    weight: 0,
  },
  'minotaur-horn': {
    id: 'minotaur-horn',
    name: 'Рог минотавра',
    type: 'misc',
    rarity: 'rare',
    spritePath: '/sprites/items/minotaur-horn.png',
    description: 'Квестовый трофей для Баюна.',
    stackable: false,
    weight: 1,
  },
  gold: {
    id: 'gold',
    name: 'Золото',
    type: 'misc',
    rarity: 'common',
    spritePath: '/sprites/items/gold.png',
    description: 'Монеты из подземелья. Кобольды могут стащить часть.',
    stackable: true,
    value: 1,
    weight: 0,
  },
} satisfies Record<string, ItemDef>;

/** One spell scroll per spell — reading it teaches the spell to an eligible
 *  caster. Generated so the catalogue stays in sync with SPELLS. */
const SCROLL_ITEMS: Record<ScrollId, ItemDef> = Object.fromEntries(
  (Object.keys(SPELLS) as SpellId[]).map((spellId) => {
    const sp = SPELLS[spellId];
    const id = `scroll-${spellId}` as ScrollId;
    const rarity: Rarity = sp.tier <= 1 ? 'common' : sp.tier <= 2 ? 'fine' : 'rare';
    return [id, {
      id,
      name: `Свиток: ${sp.name}`,
      type: 'misc',
      rarity,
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

/** Scroll loot that only teaches a class starter spell (magic-arrow / cure-light-wounds). */
export function isStarterSpellScroll(itemId: ItemId): boolean {
  const def = ITEMS[itemId];
  return def?.teachesSpell != null && isStarterSpell(def.teachesSpell);
}

export function filterStarterSpellScrolls<T extends { itemId: ItemId; count: number }>(items: T[]): T[] {
  return items.filter((it) => !isStarterSpellScroll(it.itemId));
}

export interface InventoryStack {
  itemId: ItemId;
  count: number;
}

/** How many gold coins are currently in the bag. */
export function goldCount(inv: InventoryStack[]): number {
  return inv.find((s) => s.itemId === 'gold')?.count ?? 0;
}

/** Merge legacy `save.gold` into an inventory that may already have a gold stack. */
export function mergeLegacyGold(inv: InventoryStack[], legacyGold: number): InventoryStack[] {
  if (legacyGold <= 0) return inv;
  const idx = inv.findIndex((s) => s.itemId === 'gold');
  const have = idx >= 0 ? inv[idx].count : 0;
  if (legacyGold <= have) return inv;
  const next = [...inv];
  const add = legacyGold - have;
  if (idx >= 0) next[idx] = { ...next[idx], count: next[idx].count + add };
  else next.push({ itemId: 'gold', count: add });
  return next;
}

/** Kobold-style gold theft: ~10–25% of purse, at least 1, at most 20. */
export function rollGoldTheft(purse: number): number {
  if (purse <= 0) return 0;
  const pct = 0.1 + Math.random() * 0.15;
  return Math.min(20, Math.max(1, Math.floor(purse * pct)));
}
