import type { ClassId } from './classes';
import type { DamageType } from '../combat/damage';
import { type Dice, rollDice } from '../combat/dice';

export type SpellId =
  // Mage (10)
  | 'magic-arrow'
  | 'frost-shard'
  | 'fireball'
  | 'lightning'
  | 'venom-bolt'
  | 'ice-nova'
  | 'arcane-blast'
  | 'chain-lightning'
  | 'meteor'
  | 'disintegrate'
  // Cleric (10)
  | 'cure-light-wounds'
  | 'bless'
  | 'smite'
  | 'cure-wounds'
  | 'shield-of-faith'
  | 'holy-bolt'
  | 'prayer-of-healing'
  | 'sanctuary'
  | 'greater-heal'
  | 'resurrection';

export type SpellSchool = 'mage' | 'cleric';

/** Who the spell is aimed at. `all-allies` hits the whole living party,
 *  `dead-ally` targets a fallen member (resurrection). */
export type SpellTarget =
  | 'enemy'
  | 'aoe-enemies'
  | 'ally'
  | 'all-allies'
  | 'self'
  | 'dead-ally';

/** Primary effect. Control (stun/poison) rides on damage spells via `rider`. */
export type SpellEffectKind =
  | 'damage'
  | 'heal'
  | 'heal-all'
  | 'shield'
  | 'buff-attack'
  | 'revive';

/** Which particle family plays for this spell (decoupled from spell id). */
export type SpellVfx = 'arrow' | 'fireball' | 'lightning' | 'heal';

/** A secondary status a damage spell may inflict on hit. */
export interface SpellRider {
  status: 'stun' | 'poison';
  /** Probability 0..1 of applying it. */
  chance: number;
  /** Duration in rounds. */
  turns: number;
  /** Poison damage per turn (ignored for stun). */
  power?: number;
}

export interface SpellDef {
  id: SpellId;
  name: string;
  school: SpellSchool;
  tier: 1 | 2 | 3;
  manaCost: number;
  target: SpellTarget;
  effect: SpellEffectKind;
  /** Damage/heal/shield/revive dice (XdY). Final = roll + castBonus.
   *  Pure-buff spells (bless) have none. */
  damage?: Dice;
  description: string;
  vfx: SpellVfx;
  /** Legacy sprite path — also fed to the asset preloader. */
  vfxPath: string;
  /** Which classes can KNOW this spell (cast it). */
  classes: ClassId[];
  /** Optional status rider on a successful hit (frost stun, venom, …). */
  rider?: SpellRider;
  /** buff-attack: flat attack bonus granted for `duration` rounds. */
  buffAttack?: number;
  /** Duration in rounds for buff effects. */
  duration?: number;
  /** Damage element (drives resists / log / number colour). Damage spells only. */
  element?: DamageType;
}

const ARROW_SPRITE = '/sprites/vfx/spell-magic-arrow.png';
const FIRE_SPRITE = '/sprites/vfx/spell-fireball.png';
const BOLT_SPRITE = '/sprites/vfx/spell-lightning.png';
const HEAL_SPRITE = '/sprites/vfx/spell-heal-sparkle.png';

export const SPELLS: Record<SpellId, SpellDef> = {
  // ── MAGE ──────────────────────────────────────────────────────────────────
  'magic-arrow': {
    id: 'magic-arrow',
    element: 'dark', name: 'Магическая стрела', school: 'mage', tier: 1,
    manaCost: 3, target: 'enemy', effect: 'damage', damage: { n: 1, d: 6 },
    description: 'Сгусток фиолетовой энергии — дешёвый надёжный урон.',
    vfx: 'arrow', vfxPath: ARROW_SPRITE, classes: ['mage'],
  },
  'frost-shard': {
    id: 'frost-shard',
    element: 'ice', name: 'Ледяной осколок', school: 'mage', tier: 1,
    manaCost: 4, target: 'enemy', effect: 'damage', damage: { n: 1, d: 8 },
    description: 'Острый шип льда. Может оглушить врага на раунд.',
    vfx: 'arrow', vfxPath: ARROW_SPRITE, classes: ['mage'],
    rider: { status: 'stun', chance: 0.25, turns: 1 },
  },
  fireball: {
    id: 'fireball',
    element: 'fire', name: 'Огненный шар', school: 'mage', tier: 1,
    manaCost: 6, target: 'aoe-enemies', effect: 'damage', damage: { n: 2, d: 6 },
    description: 'Взрыв пламени накрывает всех врагов в бою.',
    vfx: 'fireball', vfxPath: FIRE_SPRITE, classes: ['mage'],
  },
  lightning: {
    id: 'lightning',
    element: 'lightning', name: 'Молния', school: 'mage', tier: 2,
    manaCost: 5, target: 'enemy', effect: 'damage', damage: { n: 2, d: 8 },
    description: 'Удар молнии в одного врага. Высокий одиночный урон.',
    vfx: 'lightning', vfxPath: BOLT_SPRITE, classes: ['mage'],
  },
  'venom-bolt': {
    id: 'venom-bolt',
    element: 'poison', name: 'Ядовитая стрела', school: 'mage', tier: 2,
    manaCost: 5, target: 'enemy', effect: 'damage', damage: { n: 1, d: 4 },
    description: 'Слабый удар, но впрыскивает яд — урон каждый ход.',
    vfx: 'arrow', vfxPath: ARROW_SPRITE, classes: ['mage'],
    rider: { status: 'poison', chance: 1.0, turns: 3, power: 3 },
  },
  'ice-nova': {
    id: 'ice-nova',
    element: 'ice', name: 'Ледяная вспышка', school: 'mage', tier: 2,
    manaCost: 8, target: 'aoe-enemies', effect: 'damage', damage: { n: 2, d: 4 },
    description: 'Волна холода по всем врагам — шанс оглушить каждого.',
    vfx: 'fireball', vfxPath: FIRE_SPRITE, classes: ['mage'],
    rider: { status: 'stun', chance: 0.3, turns: 1 },
  },
  'arcane-blast': {
    id: 'arcane-blast',
    element: 'dark', name: 'Чародейский залп', school: 'mage', tier: 2,
    manaCost: 8, target: 'enemy', effect: 'damage', damage: { n: 3, d: 6 },
    description: 'Концентрированный разряд чистой магии в одну цель.',
    vfx: 'lightning', vfxPath: BOLT_SPRITE, classes: ['mage'],
  },
  'chain-lightning': {
    id: 'chain-lightning',
    element: 'lightning', name: 'Цепная молния', school: 'mage', tier: 3,
    manaCost: 11, target: 'aoe-enemies', effect: 'damage', damage: { n: 2, d: 6 },
    description: 'Молния прыгает между всеми врагами в строю.',
    vfx: 'lightning', vfxPath: BOLT_SPRITE, classes: ['mage'],
  },
  meteor: {
    id: 'meteor',
    element: 'fire', name: 'Метеор', school: 'mage', tier: 3,
    manaCost: 14, target: 'aoe-enemies', effect: 'damage', damage: { n: 3, d: 8 },
    description: 'Пылающая глыба обрушивается на весь вражеский отряд.',
    vfx: 'fireball', vfxPath: FIRE_SPRITE, classes: ['mage'],
  },
  disintegrate: {
    id: 'disintegrate',
    element: 'dark', name: 'Распад', school: 'mage', tier: 3,
    manaCost: 15, target: 'enemy', effect: 'damage', damage: { n: 5, d: 8 },
    description: 'Луч аннигиляции — сокрушительный урон по одной цели.',
    vfx: 'lightning', vfxPath: BOLT_SPRITE, classes: ['mage'],
  },

  // ── CLERIC ────────────────────────────────────────────────────────────────
  'cure-light-wounds': {
    id: 'cure-light-wounds', name: 'Лечение лёгких ран', school: 'cleric', tier: 1,
    manaCost: 4, target: 'ally', effect: 'heal', damage: { n: 2, d: 4 },
    description: 'Восстанавливает HP одному союзнику.',
    vfx: 'heal', vfxPath: HEAL_SPRITE, classes: ['cleric'],
  },
  bless: {
    id: 'bless', name: 'Благословение', school: 'cleric', tier: 1,
    manaCost: 5, target: 'all-allies', effect: 'buff-attack',
    description: 'Вся партия бьёт точнее и сильнее на 3 раунда (+2 к атаке).',
    vfx: 'heal', vfxPath: HEAL_SPRITE, classes: ['cleric'],
    buffAttack: 2, duration: 3,
  },
  smite: {
    id: 'smite',
    element: 'light', name: 'Кара', school: 'cleric', tier: 1,
    manaCost: 4, target: 'enemy', effect: 'damage', damage: { n: 1, d: 8 },
    description: 'Удар священной силы по одному врагу.',
    vfx: 'arrow', vfxPath: ARROW_SPRITE, classes: ['cleric'],
  },
  'cure-wounds': {
    id: 'cure-wounds', name: 'Лечение ран', school: 'cleric', tier: 2,
    manaCost: 7, target: 'ally', effect: 'heal', damage: { n: 3, d: 6 },
    description: 'Существенное исцеление одного союзника.',
    vfx: 'heal', vfxPath: HEAL_SPRITE, classes: ['cleric'],
  },
  'shield-of-faith': {
    id: 'shield-of-faith', name: 'Щит веры', school: 'cleric', tier: 2,
    manaCost: 6, target: 'ally', effect: 'shield', damage: { n: 2, d: 6 },
    description: 'Окутывает союзника барьером, поглощающим урон.',
    vfx: 'heal', vfxPath: HEAL_SPRITE, classes: ['cleric'],
  },
  'holy-bolt': {
    id: 'holy-bolt',
    element: 'light', name: 'Священный разряд', school: 'cleric', tier: 2,
    manaCost: 7, target: 'enemy', effect: 'damage', damage: { n: 2, d: 6 },
    description: 'Луч света жжёт врага — особенно нежить. Может оглушить.',
    vfx: 'lightning', vfxPath: BOLT_SPRITE, classes: ['cleric'],
    rider: { status: 'stun', chance: 0.2, turns: 1 },
  },
  'prayer-of-healing': {
    id: 'prayer-of-healing', name: 'Молитва исцеления', school: 'cleric', tier: 2,
    manaCost: 10, target: 'all-allies', effect: 'heal-all', damage: { n: 2, d: 6 },
    description: 'Восстанавливает HP всей живой партии.',
    vfx: 'heal', vfxPath: HEAL_SPRITE, classes: ['cleric'],
  },
  sanctuary: {
    id: 'sanctuary', name: 'Святилище', school: 'cleric', tier: 3,
    manaCost: 13, target: 'all-allies', effect: 'shield', damage: { n: 2, d: 6 },
    description: 'Барьер веры окутывает всю партию.',
    vfx: 'heal', vfxPath: HEAL_SPRITE, classes: ['cleric'],
  },
  'greater-heal': {
    id: 'greater-heal', name: 'Великое исцеление', school: 'cleric', tier: 3,
    manaCost: 12, target: 'ally', effect: 'heal', damage: { n: 5, d: 6 },
    description: 'Мощное исцеление, поднимающее союзника почти из любого состояния.',
    vfx: 'heal', vfxPath: HEAL_SPRITE, classes: ['cleric'],
  },
  resurrection: {
    id: 'resurrection', name: 'Воскрешение', school: 'cleric', tier: 3,
    manaCost: 16, target: 'dead-ally', effect: 'revive', damage: { n: 3, d: 8 },
    description: 'Возвращает павшего союзника в строй с частью здоровья.',
    vfx: 'heal', vfxPath: HEAL_SPRITE, classes: ['cleric'],
  },
};

/** Initial spells per class on character creation. */
export const STARTER_SPELLS: Record<ClassId, SpellId[]> = {
  knight: [],
  rogue: [],
  mage: ['magic-arrow'],
  cleric: ['cure-light-wounds'],
};

/** Spells granted at L1 — scroll loot should not duplicate these. */
export const STARTER_SPELL_ID_SET: ReadonlySet<SpellId> = new Set(
  Object.values(STARTER_SPELLS).flat(),
);

export function isStarterSpell(spellId: SpellId): boolean {
  return STARTER_SPELL_ID_SET.has(spellId);
}

/** All spell ids learnable by a class (used by scrolls / level-up offers). */
export function spellsForClass(classId: ClassId): SpellId[] {
  return (Object.keys(SPELLS) as SpellId[]).filter((id) => SPELLS[id].classes.includes(classId));
}

/** Spell-power bonus (Z) from the caster's casting stat: floor(stat / 3).
 *  Mirrors the melee Z (scalingStat/3). */
export function castBonus(castStat: number): number {
  return Math.floor(castStat / 3);
}

/** Roll a spell's effect (XdY + castBonus + focus spell-power). On a crit the
 *  dice roll twice. Mirrors melee exactly: dice + floor(stat/3) + flat gear
 *  bonus. `castStat` = casting attribute (INT/FAITH) value — drives both the
 *  Z bonus and the crit chance. `spellPower` = flat bonus from equipped focuses
 *  (parallel to a weapon's flat bonus); it adds to damage/heal but NOT to crit.
 *  Buff spells (no dice) return 0. */
export function rollSpellEffect(
  spell: SpellDef,
  castStat: number,
  spellPower = 0,
): { amount: number; crit: boolean } {
  const crit = Math.floor(Math.random() * 100) < 4 + Math.floor(castStat / 3);
  if (!spell.damage) return { amount: 0, crit: false };
  const amount = rollDice(spell.damage, crit) + castBonus(castStat) + spellPower;
  return { amount, crit };
}
