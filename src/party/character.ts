import type { Attribute, ClassId } from '../data/classes';
import { CLASSES } from '../data/classes';
import type { EquipSlot, ItemId } from '../data/items';
import { ITEMS, categoryScaling, categoryDamageType, type WeaponCategory } from '../data/items';
import type { DamageType } from '../combat/damage';
import { type Dice, avgDice, withBonus } from '../combat/dice';

const FISTS: Dice = { n: 1, d: 2 };
import type { SpellId } from '../data/spells';
import { STARTER_SPELLS } from '../data/spells';
import type { SkillId } from '../data/character-skills';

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
  /** Learned skills (proficiencies/abilities). */
  skills: SkillId[];
  /** Unspent free characteristic points from level-ups. */
  pendingPoints: number;
  row: Row;
  /** Turns the hero is stunned for (skips that many turns). 0 = not stunned. */
  stunned: number;
  /** Temporary HP barrier (cleric ward) — absorbs damage before real HP.
   *  Combat-transient; reset when a fight starts/ends. */
  shield: number;
  /** Flat attack bonus for `turns` rounds (cleric blessing). Null = none. */
  atkBuff: { amount: number; turns: number } | null;
  /** Flat defense bonus/penalty for `turns` rounds (blessing / corrosion). */
  defBuff: { amount: number; turns: number } | null;
  /** Horror (flying-eye fear): skip the next turn. */
  forcedDefend: boolean;
  /** Active poison (necromancer venom): `power` damage at the start of the
   *  hero's turn for `turns` more rounds. Null = not poisoned. */
  poison: { turns: number; power: number } | null;
}

export interface EffectiveStats {
  /** Main-hand melee damage dice (weapon XdY + Z folded into bonus). */
  meleeDamage: Dice;
  /** Off-hand damage dice when dual-wielding (no stat Z → weaker), else null. */
  offhandDamage: Dice | null;
  /** Average main-hand damage — for UI comparison/deltas. */
  avgDamage: number;
  defense: number;
  defenseBonus: number;
  hpMax: number;
  manaMax: number;
  baseDefense: number;
  /** Aggregated resistances (%) from equipped gear (+ class base, later). */
  resists: Partial<Record<DamageType, number>>;
  /** Attribute that scaled the melee attack (weapon override or class default). */
  scalingAttr: Attribute;
  /** Effective value of the scaling attribute — drives to-hit & crit. */
  scalingValue: number;
  /** Effective DEX — drives dodge & initiative. */
  dexValue: number;
  /** True when the hero gets a second off-hand swing (rogue, two light weapons). */
  dualWield: boolean;
  /** Total spell-power bonus from equipped caster focuses. */
  spellPower: number;
}

export const HAND_SLOTS: EquipSlot[] = ['leftHand', 'rightHand'];

/** A hand item that deals melee damage (has damage dice). */
export function isWeaponItem(id: ItemId | undefined): boolean {
  return !!id && ITEMS[id].damage != null;
}

/** The two-handed weapon currently held (stored in rightHand by convention). */
export function heldTwoHander(eq: Equipment): ItemId | null {
  const r = eq.rightHand;
  return r && ITEMS[r].grip === 'two-hand' ? r : null;
}

const CASTER_SWING_CATEGORIES = new Set<WeaponCategory>(['staff', 'wand', 'tome']);

function isCasterSwingWeapon(id: ItemId | undefined): boolean {
  if (!id) return false;
  const cat = ITEMS[id].category;
  return !!cat && CASTER_SWING_CATEGORIES.has(cat);
}

/** Swing SFX style from equipped hands (not the same as mechanical dual-wield). */
export type HeroSwingStyle = 'onehand' | 'twohand' | 'dual' | 'staff';

export function heroSwingStyle(c: Character): HeroSwingStyle {
  const main = mainWeapon(c.equipment);
  // Staff / wand / tome — wood-and-arcane whoosh, not steel.
  if (isCasterSwingWeapon(main) || isCasterSwingWeapon(heldTwoHander(c.equipment) ?? undefined)) {
    return 'staff';
  }
  if (heldTwoHander(c.equipment)) return 'twohand';
  const rh = c.equipment.rightHand;
  const lh = c.equipment.leftHand;
  // Any two damaging weapons → dual swing cue (sword+dagger counts).
  if (isWeaponItem(rh) && isWeaponItem(lh)) return 'dual';
  return 'onehand';
}

/** Pick the primary (main-hand) weapon: highest average damage, right hand wins ties. */
export function mainWeapon(eq: Equipment): ItemId | undefined {
  const hands = [eq.rightHand, eq.leftHand].filter(Boolean) as ItemId[];
  const weapons = hands.filter((id) => ITEMS[id].damage != null);
  if (weapons.length === 0) return undefined;
  return weapons.reduce((best, id) =>
    avgDice(ITEMS[id].damage!) > avgDice(ITEMS[best].damage!) ? id : best, weapons[0]);
}

/** Off-hand weapon id when dual-wielding (the non-main light weapon). */
export function offhandWeapon(c: Character): ItemId | undefined {
  const main = mainWeapon(c.equipment);
  const rh = c.equipment.rightHand;
  const lh = c.equipment.leftHand;
  if (!main || !rh || !lh) return undefined;
  const bothLight =
    ITEMS[rh].grip === 'light' && ITEMS[lh].grip === 'light' &&
    isWeaponItem(rh) && isWeaponItem(lh);
  if (!bothLight || !c.skills.includes('dual-blades')) return undefined;
  return main === rh ? lh : rh;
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

/** Toughness: how many turns of an incoming status (poison/stun) the hero's
 *  Constitution shrugs off. Universal CON hook. */
export function statusResistTurns(c: Character): number {
  return Math.max(0, Math.floor((effectiveAttr(c, 'con') - 10) / 6));
}

export function baseDefense(c: Pick<Character, 'classId' | 'attributes'>): number {
  const cls = CLASSES[c.classId];
  return cls.baseDefense + Math.floor(c.attributes.con / 4);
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

  // Primary (main-hand) weapon dictates the melee scaling stat & damage dice.
  const mainId = mainWeapon(c.equipment);
  const scalingAttr: Attribute = mainId ? weaponScaling(mainId) : cls.meleeStat;
  // Z = stat modifier (scalingStat / 3), added to the weapon's own dice/bonus.
  const z = Math.floor(eff(scalingAttr) / 3);
  const mainDice = mainId ? ITEMS[mainId].damage ?? FISTS : FISTS;
  const meleeDamage = withBonus(mainDice, z);

  // Защита = единая физическая митигация: классовая база + стойкость тела
  // (CON) + броня. DEX сюда НЕ входит (у него уже есть уклонение/инициатива).
  const bd = cls.baseDefense + Math.floor(eff('con') / 4);

  // Defense, spell-power & resists sum across ALL equipped items.
  let defBonus = 0;
  let spellPower = 0;
  const resists: Partial<Record<DamageType, number>> = {};
  for (const slot of Object.keys(c.equipment) as EquipSlot[]) {
    const id = c.equipment[slot];
    if (!id) continue;
    const def = ITEMS[id];
    if (def.armorDefense) defBonus += def.armorDefense;
    if (def.spellPower) spellPower += def.spellPower;
    if (def.resists) {
      for (const [k, v] of Object.entries(def.resists) as [DamageType, number][]) {
        resists[k] = (resists[k] ?? 0) + v;
      }
    }
  }

  // Faith hardens everyone a little against the elements (universal hook).
  const faithResist = Math.floor(eff('faith') / 4);
  if (faithResist > 0) {
    for (const k of ['fire', 'ice', 'lightning', 'dark', 'light'] as DamageType[]) {
      resists[k] = (resists[k] ?? 0) + faithResist;
    }
  }

  // Dual-wield: rogue holding two LIGHT weapons gets a second swing.
  const rh = c.equipment.rightHand;
  const lh = c.equipment.leftHand;
  const bothLight =
    !!rh && !!lh &&
    ITEMS[rh].grip === 'light' && ITEMS[lh].grip === 'light' &&
    isWeaponItem(rh) && isWeaponItem(lh);
  const dualWield = c.skills.includes('dual-blades') && bothLight;

  let offhandDamage: Dice | null = null;
  if (dualWield) {
    // Off-hand = the weapon that ISN'T the main one. No stat Z (weaker swing).
    const offId = mainId === rh ? lh : rh;
    if (offId && ITEMS[offId].damage) offhandDamage = { ...ITEMS[offId].damage! };
  }

  return {
    baseDefense: bd,
    defenseBonus: defBonus,
    defense: bd + defBonus,
    meleeDamage,
    offhandDamage,
    avgDamage: avgDice(meleeDamage),
    resists,
    scalingAttr,
    scalingValue: eff(scalingAttr),
    dexValue: eff('dex'),
    dualWield,
    spellPower,
    hpMax: c.hpMax,
    manaMax: c.manaMax,
  };
}

/** The physical damage sub-type this hero's melee deals — from the main-hand
 *  weapon (explicit override → category default → bludgeoning unarmed). */
export function meleeDamageTypeOf(c: Character): DamageType {
  const mainId = mainWeapon(c.equipment);
  if (!mainId) return 'bludgeoning';
  const def = ITEMS[mainId];
  return def.damageType ?? categoryDamageType(def.category) ?? 'bludgeoning';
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

/** Hard cap a characteristic can reach via growth. */
export const STAT_HARD_CAP = 25;

/** What a single level grants automatically (excludes the free point). */
export function levelGains(level: number): { primary: boolean; secondary: boolean; free: boolean } {
  return {
    primary: level % 2 === 0,                 // 2,4,6,…  (+10 by 20)
    secondary: level % 3 === 0,               // 3,6,9,…  (+6 by 20)
    free: level % 5 === 0,                     // 5,10,15,20 (+4 to spend)
  };
}

/** Apply one level-up: auto-grows the class's primary/secondary characteristics
 *  on schedule, banks a free point on milestone levels, then recomputes caps.
 *  Caller surfaces `pendingPoints` so the player can spend the free point(s). */
export function applyLevelUp(c: Character): Character {
  const cls = CLASSES[c.classId];
  const newLevel = c.level + 1;
  const g = levelGains(newLevel);
  const attrs = { ...c.attributes };
  const bump = (a: Attribute) => { attrs[a] = Math.min(STAT_HARD_CAP, attrs[a] + 1); };
  if (g.primary) bump(cls.primaryAttr);
  if (g.secondary) bump(cls.secondaryAttr);
  const pendingPoints = c.pendingPoints + (g.free ? 1 : 0);
  return recomputeMaxes({ ...c, level: newLevel, attributes: attrs, pendingPoints });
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
    skills: [...cls.startingSkills],
    pendingPoints: 0,
    row: defaultRow(draft.classId),
    stunned: 0,
    shield: 0,
    atkBuff: null,
    defBuff: null,
    forcedDefend: false,
    poison: null,
  };
}

function makeId(): string {
  return Math.random().toString(36).slice(2, 10);
}
