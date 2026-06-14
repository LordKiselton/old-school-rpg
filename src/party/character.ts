import type { Attribute, ClassId } from '../data/classes';
import { CLASSES } from '../data/classes';
import type { EquipSlot, ItemId } from '../data/items';
import { ITEMS } from '../data/items';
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
}

export function baseAttack(c: Pick<Character, 'classId' | 'attributes'>): number {
  const cls = CLASSES[c.classId];
  return cls.baseAttack + Math.floor(c.attributes.str / 4);
}

export function baseDefense(c: Pick<Character, 'classId' | 'attributes'>): number {
  const cls = CLASSES[c.classId];
  return cls.baseDefense + Math.floor(c.attributes.dex / 6);
}

export function effectiveStats(c: Character): EffectiveStats {
  const ba = baseAttack(c);
  const bd = baseDefense(c);
  let atkBonus = 0;
  let defBonus = 0;
  for (const slot of Object.keys(c.equipment) as EquipSlot[]) {
    const id = c.equipment[slot];
    if (!id) continue;
    const def = ITEMS[id];
    if (def.weaponAttack) atkBonus += def.weaponAttack;
    if (def.armorDefense) defBonus += def.armorDefense;
  }
  return {
    baseAttack: ba,
    baseDefense: bd,
    attackBonus: atkBonus,
    defenseBonus: defBonus,
    attack: ba + atkBonus,
    defense: bd + defBonus,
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

/** Apply one level-up: bumps level, recomputes hpMax/manaMax from class
 * formula, and on every 3rd level grants +1 to the class primary attribute.
 * HP/mana current values are bumped by the delta so that levelling never
 * leaves the hero with a hp ratio loss. */
export function applyLevelUp(c: Character): Character {
  const cls = CLASSES[c.classId];
  const newLevel = c.level + 1;

  let attrs = c.attributes;
  if (newLevel % 3 === 0) {
    attrs = { ...attrs, [cls.primaryAttr]: attrs[cls.primaryAttr] + 1 };
  }
  // Recompute HP/mana caps from current CON/INT
  const newHpMax = Math.max(1, Math.floor(cls.baseHp + cls.hpPerCon * attrs.con) + (newLevel - 1) * 4);
  const newManaMax = cls.baseMana > 0
    ? Math.max(0, Math.floor(cls.baseMana + cls.manaPerInt * attrs.int) + (newLevel - 1) * 2)
    : 0;
  const hpDelta = newHpMax - c.hpMax;
  const manaDelta = newManaMax - c.manaMax;

  return {
    ...c,
    level: newLevel,
    attributes: attrs,
    hpMax: newHpMax,
    manaMax: newManaMax,
    hp: Math.min(newHpMax, c.hp + hpDelta),
    mana: Math.min(newManaMax, c.mana + manaDelta),
  };
}

export function canEquip(c: Character, itemId: ItemId): boolean {
  const def = ITEMS[itemId];
  if (!def.slot) return false;
  if (def.classes && !def.classes.includes(c.classId)) return false;
  if (c.status === 'dead') return false;
  return true;
}

export function rollAttributes(): Attributes {
  return {
    str: roll3d6(),
    int: roll3d6(),
    dex: roll3d6(),
    con: roll3d6(),
    luck: roll3d6(),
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

export function makeCharacter(draft: CharacterDraft): Character {
  const cls = CLASSES[draft.classId];
  const hpMax = Math.max(1, Math.floor(cls.baseHp + cls.hpPerCon * draft.attributes.con));
  const manaMax = Math.max(0, Math.floor(cls.baseMana + cls.manaPerInt * draft.attributes.int));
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
  };
}

function makeId(): string {
  return Math.random().toString(36).slice(2, 10);
}
