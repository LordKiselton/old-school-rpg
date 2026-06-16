import type { Attribute, ClassId } from '../data/classes';
import { CLASSES } from '../data/classes';
import type { EquipSlot, ItemId } from '../data/items';
import { ITEMS, categoryScaling } from '../data/items';
import type { SpellId } from '../data/spells';
import { STARTER_SPELLS } from '../data/spells';

export type Gender = 'm' | 'f';
export type Status = 'ok' | 'unconscious' | 'dead';
export type Attributes = Record<Attribute, number>;
export type Row = 'front' | 'back';

export type Equipment = Partial<Record<EquipSlot, ItemId>>;

/** Default row by class: tanky frontline (knight, cleric) — front;
 * fragile / ranged (mage, rogue) — back. */
export function defaultRow(classId: ClassId): Row {
  switch (classId) {
    case 'knight':
    case 'cleric':
      return 'front';
    case 'mage':
    case 'rogue':
      return 'back';
  }
}

export interface Character {
  id: string;
  name: string;
  classId: ClassId;
  gender: Gender;
  portraitId: number;
  attributes: Attributes;
  hp: number;
  hpMax: number;
  mana: number;
  manaMax: number;
  level: number;
  xp: number;
  status: Status;
  equipment: Equipment;
  spells: SpellId[];
  row: Row;
  /** Turns the hero is stunned for (skips that many turns). 0 = not stunned. */
  stunned: number;
  /** Temporary HP barrier (cleric ward) — absorbs damage before real HP.
   *  Combat-transient; reset when a fight starts/ends. */
  shield: number;
  /** Flat attack bonus for `turns` rounds (cleric blessing). Null = none. */
  atkBuff: { amount: number; turns: number } | null;
  /** Active poison (necromancer venom): `power` damage at the start of the
   *  hero's turn for `turns` more rounds. Null = not poisoned. */
  poison: { turns: number; power: number } | null;
}

export interface EffectiveStats {
  attack: number;
  defense: number;
  attackBonus: number;
  defenseBonus: number;
  hpMax: number;
  manaMax: number;
  baseAttack: number;
  baseDefense: number;
  /** Flat physical damage reduction from CON. */
  physResist: number;
  /** Attribute that scaled the melee attack (weapon override or class default). */
  scalingAttr: Attribute;
  /** Off-hand attack value when dual-wielding (null otherwise). */
  offhandAttack: number | null;
  /** True when the hero gets a second off-hand swing (rogue, two light weapons). */
  dualWield: boolean;
  /** Total spell-power bonus from equipped caster focuses. */
  spellPower: number;
}

export const HAND_SLOTS: EquipSlot[] = ['leftHand', 'rightHand'];

/** A hand item that deals melee damage (has weaponAttack). */
function isWeaponItem(id: ItemId | undefined): boolean {
  return !!id && ITEMS[id].weaponAttack != null;
}

/** The two-handed weapon currently held (stored in rightHand by convention). */
export function heldTwoHander(eq: Equipment): ItemId | null {
  const r = eq.rightHand;
  return r && ITEMS[r].grip === 'two-hand' ? r : null;
}

/** Pick the primary (main-hand) weapon: highest weaponAttack, right hand wins ties. */
function mainWeapon(eq: Equipment): ItemId | undefined {
  const hands = [eq.rightHand, eq.leftHand].filter(Boolean) as ItemId[];
  const weapons = hands.filter((id) => ITEMS[id].weaponAttack != null);
  if (weapons.length === 0) return undefined;
  return weapons.reduce((best, id) =>
    ITEMS[id].weaponAttack! > ITEMS[best].weaponAttack! ? id : best, weapons[0]);
}

/** Sum of attribute bonuses granted by all equipped items. */
export function equipAttrBonus(c: Character): Partial<Record<Attribute, number>> {
  const out: Partial<Record<Attribute, number>> = {};
  for (const slot of Object.keys(c.equipment) as EquipSlot[]) {
    const id = c.equipment[slot];
    if (!id) continue;
    const ab = ITEMS[id].attrBonus;
    if (!ab) continue;
    for (const k of Object.keys(ab) as Attribute[]) {
      out[k] = (out[k] ?? 0) + (ab[k] ?? 0);
    }
  }
  return out;
}

/** Effective attribute value (base + equipment bonuses). */
export function effectiveAttr(c: Character, a: Attribute): number {
  return c.attributes[a] + (equipAttrBonus(c)[a] ?? 0);
}

/** Innate (unarmed) attack — class base + melee-stat scaling. */
export function baseAttack(c: Pick<Character, 'classId' | 'attributes'>): number {
  const cls = CLASSES[c.classId];
  return cls.baseAttack + Math.floor(c.attributes[cls.meleeStat] / 4);
}

export function baseDefense(c: Pick<Character, 'classId' | 'attributes'>): number {
  const cls = CLASSES[c.classId];
  return cls.baseDefense + Math.floor(c.attributes.dex / 6);
}

/** Scaling attribute of a weapon: explicit override → category default. */
function weaponScaling(id: ItemId): Attribute {
  const def = ITEMS[id];
  if (def.scalingAttr) return def.scalingAttr;
  if (def.category) return categoryScaling(def.category);
  return 'str';
}

export function effectiveStats(c: Character): EffectiveStats {
  const cls = CLASSES[c.classId];
  const bonus = equipAttrBonus(c);
  const eff = (a: Attribute) => c.attributes[a] + (bonus[a] ?? 0);

  // Primary (main-hand) weapon dictates the melee scaling stat & attack bonus.
  const mainId = mainWeapon(c.equipment);
  const scalingAttr: Attribute = mainId ? weaponScaling(mainId) : cls.meleeStat;
  const atkBonus = mainId ? (ITEMS[mainId].weaponAttack ?? 0) : 0;

  const ba = cls.baseAttack + Math.floor(eff(scalingAttr) / 4);
  const bd = cls.baseDefense + Math.floor(eff('dex') / 6);

  // Defense & spell-power sum across ALL equipped items (shield, armor, tome…).
  let defBonus = 0;
  let spellPower = 0;
  for (const slot of Object.keys(c.equipment) as EquipSlot[]) {
    const id = c.equipment[slot];
    if (!id) continue;
    const def = ITEMS[id];
    if (def.armorDefense) defBonus += def.armorDefense;
    if (def.spellPower) spellPower += def.spellPower;
  }

  // Dual-wield: rogue holding two LIGHT weapons gets a second swing.
  const rh = c.equipment.rightHand;
  const lh = c.equipment.leftHand;
  const bothLight =
    !!rh && !!lh &&
    ITEMS[rh].grip === 'light' && ITEMS[lh].grip === 'light' &&
    isWeaponItem(rh) && isWeaponItem(lh);
  const dualWield = cls.combat.dualWield && bothLight;

  let offhandAttack: number | null = null;
  if (dualWield) {
    // Off-hand = the weapon that ISN'T the main one.
    const offId = mainId === rh ? lh : rh;
    if (offId) {
      const offScale = weaponScaling(offId);
      offhandAttack =
        cls.baseAttack + Math.floor(eff(offScale) / 4) + (ITEMS[offId].weaponAttack ?? 0);
    }
  }

  return {
    baseAttack: ba,
    baseDefense: bd,
    attackBonus: atkBonus,
    defenseBonus: defBonus,
    attack: ba + atkBonus,
    defense: bd + defBonus,
    physResist: Math.floor(eff('con') / 8),
    scalingAttr,
    offhandAttack,
    dualWield,
    spellPower,
    hpMax: c.hpMax,
    manaMax: c.manaMax,
  };
}

/** Cumulative XP required to reach the given level (1-indexed).
 * `XP_FOR_LEVEL[level]` = total XP a character needs to BE that level.
 * Level 1 starts at 0 XP, reaching level 2 needs 10 XP total, etc.
 * Index 0 is a filler. Soft exponential — ~5-7 levels in a 1-hour demo. */
export const XP_FOR_LEVEL: number[] = [0, 0, 10, 30, 80, 200, 500, 1100, 2400];

export function xpToNextLevel(level: number): number {
  if (level >= XP_FOR_LEVEL.length - 1) return Infinity;
  return XP_FOR_LEVEL[level + 1] - XP_FOR_LEVEL[level];
}

export function xpProgressInLevel(c: Pick<Character, 'level' | 'xp'>): { current: number; needed: number } {
  if (c.level >= XP_FOR_LEVEL.length - 1) return { current: 0, needed: Infinity };
  const startOfLevel = XP_FOR_LEVEL[c.level];
  const startOfNext = XP_FOR_LEVEL[c.level + 1];
  return {
    current: Math.max(0, c.xp - startOfLevel),
    needed: startOfNext - startOfLevel,
  };
}

/** Max-HP from class, level, and an (already effective) CON value. */
export function computeHpMax(classId: ClassId, level: number, con: number): number {
  const cls = CLASSES[classId];
  return Math.max(1, Math.floor(cls.baseHp + cls.hpPerCon * con) + (level - 1) * 4);
}

/** Max-mana from class, level, and an (already effective) casting-stat value. */
export function computeManaMax(classId: ClassId, level: number, castVal: number): number {
  const cls = CLASSES[classId];
  return cls.baseMana > 0
    ? Math.max(0, Math.floor(cls.baseMana + cls.manaPerCast * castVal) + (level - 1) * 2)
    : 0;
}

/** Recompute hpMax/manaMax from EFFECTIVE attributes (base + equipment) and
 *  reconcile current hp/mana: a positive max delta (e.g. equipping a +CON
 *  amulet) raises current by the same amount so a full hero stays full and
 *  there's no equip/unequip exploit; a negative delta clamps down. Current
 *  values of 0 (unconscious / dead) are never revived. */
export function recomputeMaxes(c: Character): Character {
  const con = effectiveAttr(c, 'con');
  const castVal = effectiveAttr(c, CLASSES[c.classId].castStat);
  const hpMax = computeHpMax(c.classId, c.level, con);
  const manaMax = computeManaMax(c.classId, c.level, castVal);
  const hpGrow = c.hp > 0 ? Math.max(0, hpMax - c.hpMax) : 0;
  const manaGrow = Math.max(0, manaMax - c.manaMax);
  return {
    ...c,
    hpMax,
    manaMax,
    hp: Math.min(hpMax, c.hp + hpGrow),
    mana: Math.min(manaMax, c.mana + manaGrow),
  };
}

/** Apply one level-up: bumps level, grants +1 to the class primary attribute
 * every 3rd level, then recomputes HP/mana caps (level + effective attrs). */
export function applyLevelUp(c: Character): Character {
  const cls = CLASSES[c.classId];
  const newLevel = c.level + 1;
  let attrs = c.attributes;
  if (newLevel % 3 === 0) {
    attrs = { ...attrs, [cls.primaryAttr]: attrs[cls.primaryAttr] + 1 };
  }
  return recomputeMaxes({ ...c, level: newLevel, attributes: attrs });
}

export function canEquip(c: Character, itemId: ItemId): boolean {
  const def = ITEMS[itemId];
  if (!def.slot) return false;
  if (c.status === 'dead') return false;
  if (def.classes && !def.classes.includes(c.classId)) return false;
  const rules = CLASSES[c.classId].combat;
  if (def.slot === 'hand') {
    if (def.category && !rules.categories.includes(def.category)) return false;
    if (def.grip === 'two-hand' && !rules.twoHand) return false;
  }
  return true;
}

/** Compute equipment after placing `itemId`, plus items displaced to the bag.
 *  `hand` chooses which hand for one-hand/light items (default right). A
 *  two-handed weapon always takes both hands; equipping into a hand clears
 *  any held two-hander. */
export function placeEquip(
  eq: Equipment,
  itemId: ItemId,
  hand: 'leftHand' | 'rightHand' = 'rightHand',
): { equipment: Equipment; displaced: ItemId[] } {
  const def = ITEMS[itemId];
  const next: Equipment = { ...eq };
  const displaced: ItemId[] = [];
  const drop = (slot: EquipSlot) => {
    const cur = next[slot];
    if (cur) {
      displaced.push(cur);
      delete next[slot];
    }
  };

  if (def.slot === 'armor' || def.slot === 'accessory') {
    drop(def.slot);
    next[def.slot] = itemId;
    return { equipment: next, displaced };
  }

  // Hand item.
  if (def.grip === 'two-hand') {
    drop('leftHand');
    drop('rightHand');
    next.rightHand = itemId;
    return { equipment: next, displaced };
  }

  // One-hand / light: clear a held two-hander first (it occupies both hands).
  if (heldTwoHander(next)) {
    drop('rightHand');
    drop('leftHand');
  }
  drop(hand);
  next[hand] = itemId;
  return { equipment: next, displaced };
}

export function rollAttributes(): Attributes {
  return {
    str: roll3d6(),
    int: roll3d6(),
    dex: roll3d6(),
    con: roll3d6(),
    faith: roll3d6(),
  };
}

function roll3d6(): number {
  return roll(6) + roll(6) + roll(6);
}

function roll(sides: number): number {
  return Math.floor(Math.random() * sides) + 1;
}

export interface CharacterDraft {
  name: string;
  classId: ClassId;
  gender: Gender;
  portraitId: number;
  attributes: Attributes;
}

/** Class starting kit: hands (left→right) + body armor. Gives each hero an
 *  immediate combat identity at L1 — rogue already dual-wields, mage already
 *  channels a staff — so the very first fight plays the way the class should.
 *  Dungeon loot upgrades from here. */
const STARTER_EQUIP: Record<ClassId, { hands: ItemId[]; armor?: ItemId }> = {
  knight: { hands: ['sword'], armor: 'leather-armor' },
  mage: { hands: ['apprentice-staff'], armor: 'mage-robe' },
  rogue: { hands: ['dagger', 'dagger'], armor: 'leather-armor' },
  cleric: { hands: ['mace'], armor: 'leather-armor' },
};

/** Shared party supplies handed out at the start of a new game. */
export const STARTER_PARTY_ITEMS: { itemId: ItemId; count: number }[] = [
  { itemId: 'rations', count: 3 },
  { itemId: 'potion-health', count: 2 },
  { itemId: 'potion-mana', count: 1 },
];

/** Return a copy of `c` wearing its class starting kit, with HP/mana caps
 *  recomputed (so a +stat focus already counts toward full hp/mana). */
export function withStarterGear(c: Character): Character {
  const kit = STARTER_EQUIP[c.classId];
  let eq: Equipment = {};
  for (const id of kit.hands) {
    // First hand → right, second → left (dual-wield). placeEquip handles
    // two-handers (staff) occupying both hands automatically.
    const hand = eq.rightHand ? 'leftHand' : 'rightHand';
    eq = placeEquip(eq, id, hand).equipment;
  }
  if (kit.armor) eq = placeEquip(eq, kit.armor).equipment;
  return recomputeMaxes({ ...c, equipment: eq });
}

export function makeCharacter(draft: CharacterDraft): Character {
  const cls = CLASSES[draft.classId];
  const hpMax = computeHpMax(draft.classId, 1, draft.attributes.con);
  const manaMax = computeManaMax(draft.classId, 1, draft.attributes[cls.castStat]);
  return {
    id: makeId(),
    name: draft.name,
    classId: draft.classId,
    gender: draft.gender,
    portraitId: draft.portraitId,
    attributes: { ...draft.attributes },
    hp: hpMax,
    hpMax,
    mana: manaMax,
    manaMax,
    level: 1,
    xp: 0,
    status: 'ok',
    equipment: {},
    spells: [...STARTER_SPELLS[draft.classId]],
    row: defaultRow(draft.classId),
    stunned: 0,
    shield: 0,
    atkBuff: null,
    poison: null,
  };
}

function makeId(): string {
  return Math.random().toString(36).slice(2, 10);
}
