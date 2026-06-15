import type { ClassId } from './classes';

export type SpellId = 'magic-arrow' | 'fireball' | 'lightning' | 'cure-light-wounds';
export type SpellSchool = 'mage' | 'cleric';
export type SpellTarget = 'enemy' | 'aoe-enemies' | 'ally' | 'self';
export type SpellEffectKind = 'damage' | 'heal';

export interface SpellDef {
  id: SpellId;
  name: string;
  school: SpellSchool;
  tier: 1 | 2 | 3;
  manaCost: number;
  target: SpellTarget;
  effect: SpellEffectKind;
  /** Base damage/heal before stat scaling. Final = base + d4 + INT_bonus. */
  basePower: number;
  description: string;
  /** Sprite path for the projectile/overlay sprite (Phase F VFX). */
  vfxPath: string;
  /** Which classes can KNOW this spell (cast it). */
  classes: ClassId[];
}

export const SPELLS: Record<SpellId, SpellDef> = {
  'magic-arrow': {
    id: 'magic-arrow',
    name: 'Магическая стрела',
    school: 'mage',
    tier: 1,
    manaCost: 3,
    target: 'enemy',
    effect: 'damage',
    basePower: 4,
    description: 'Сгусток фиолетовой энергии — низкий урон, дешёвый каст.',
    vfxPath: '/sprites/vfx/spell-magic-arrow.png',
    classes: ['mage'],
  },
  fireball: {
    id: 'fireball',
    name: 'Огненный шар',
    school: 'mage',
    tier: 1,
    manaCost: 6,
    target: 'aoe-enemies',
    effect: 'damage',
    basePower: 5,
    description: 'Взрыв пламени накрывает всех врагов в бою.',
    vfxPath: '/sprites/vfx/spell-fireball.png',
    classes: ['mage'],
  },
  lightning: {
    id: 'lightning',
    name: 'Молния',
    school: 'mage',
    tier: 1,
    manaCost: 5,
    target: 'enemy',
    effect: 'damage',
    basePower: 7,
    description: 'Удар молнии в одного врага. Высокий одиночный урон.',
    vfxPath: '/sprites/vfx/spell-lightning.png',
    classes: ['mage'],
  },
  'cure-light-wounds': {
    id: 'cure-light-wounds',
    name: 'Лечение лёгких ран',
    school: 'cleric',
    tier: 1,
    manaCost: 4,
    target: 'ally',
    effect: 'heal',
    basePower: 8,
    description: 'Восстанавливает HP одному союзнику.',
    vfxPath: '/sprites/vfx/spell-heal-sparkle.png',
    classes: ['cleric'],
  },
};

/** Initial spells per class on character creation. */
export const STARTER_SPELLS: Record<ClassId, SpellId[]> = {
  knight: [],
  rogue: [],
  mage: ['magic-arrow'],
  cleric: ['cure-light-wounds'],
};

/** Spell-power bonus from the caster's casting stat: floor(stat / 4).
 *  Mirrors STR/4 for melee. */
export function castBonus(castStat: number): number {
  return Math.floor(castStat / 4);
}

/** Roll spell effect. `casterPower` is the value of the caster's casting
 *  attribute (INT for mages, FAITH for clerics). */
export function rollSpellEffect(
  spell: SpellDef,
  casterPower: number,
): { amount: number; d4: number; crit: boolean } {
  const d4 = Math.floor(Math.random() * 4) + 1;
  // Crit is its own DEX/stat-scaled roll (~8-10%), not a flat 25% on max die.
  const crit = Math.floor(Math.random() * 100) < 4 + Math.floor(casterPower / 3);
  let amount = spell.basePower + d4 + castBonus(casterPower);
  if (crit) amount = Math.floor(amount * 1.5);
  return { amount, d4, crit };
}
