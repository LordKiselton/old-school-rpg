import type { ClassId } from './classes';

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
  /** Base damage/heal/shield/revive amount before stat scaling.
   *  Final = base + d4 + castBonus. Pure-buff spells leave this 0. */
  basePower: number;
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
}

const ARROW_SPRITE = '/sprites/vfx/spell-magic-arrow.png';
const FIRE_SPRITE = '/sprites/vfx/spell-fireball.png';
const BOLT_SPRITE = '/sprites/vfx/spell-lightning.png';
const HEAL_SPRITE = '/sprites/vfx/spell-heal-sparkle.png';

export const SPELLS: Record<SpellId, SpellDef> = {
  // ── MAGE ──────────────────────────────────────────────────────────────────
  'magic-arrow': {
    id: 'magic-arrow', name: 'Магическая стрела', school: 'mage', tier: 1,
    manaCost: 3, target: 'enemy', effect: 'damage', basePower: 4,
    description: 'Сгусток фиолетовой энергии — дешёвый надёжный урон.',
    vfx: 'arrow', vfxPath: ARROW_SPRITE, classes: ['mage'],
  },
  'frost-shard': {
    id: 'frost-shard', name: 'Ледяной осколок', school: 'mage', tier: 1,
    manaCost: 4, target: 'enemy', effect: 'damage', basePower: 5,
    description: 'Острый шип льда. Может оглушить врага на раунд.',
    vfx: 'arrow', vfxPath: ARROW_SPRITE, classes: ['mage'],
    rider: { status: 'stun', chance: 0.25, turns: 1 },
  },
  fireball: {
    id: 'fireball', name: 'Огненный шар', school: 'mage', tier: 1,
    manaCost: 6, target: 'aoe-enemies', effect: 'damage', basePower: 5,
    description: 'Взрыв пламени накрывает всех врагов в бою.',
    vfx: 'fireball', vfxPath: FIRE_SPRITE, classes: ['mage'],
  },
  lightning: {
    id: 'lightning', name: 'Молния', school: 'mage', tier: 2,
    manaCost: 5, target: 'enemy', effect: 'damage', basePower: 8,
    description: 'Удар молнии в одного врага. Высокий одиночный урон.',
    vfx: 'lightning', vfxPath: BOLT_SPRITE, classes: ['mage'],
  },
  'venom-bolt': {
    id: 'venom-bolt', name: 'Ядовитая стрела', school: 'mage', tier: 2,
    manaCost: 5, target: 'enemy', effect: 'damage', basePower: 3,
    description: 'Слабый удар, но впрыскивает яд — урон каждый ход.',
    vfx: 'arrow', vfxPath: ARROW_SPRITE, classes: ['mage'],
    rider: { status: 'poison', chance: 1.0, turns: 3, power: 3 },
  },
  'ice-nova': {
    id: 'ice-nova', name: 'Ледяная вспышка', school: 'mage', tier: 2,
    manaCost: 8, target: 'aoe-enemies', effect: 'damage', basePower: 4,
    description: 'Волна холода по всем врагам — шанс оглушить каждого.',
    vfx: 'fireball', vfxPath: FIRE_SPRITE, classes: ['mage'],
    rider: { status: 'stun', chance: 0.3, turns: 1 },
  },
  'arcane-blast': {
    id: 'arcane-blast', name: 'Чародейский залп', school: 'mage', tier: 2,
    manaCost: 8, target: 'enemy', effect: 'damage', basePower: 11,
    description: 'Концентрированный разряд чистой магии в одну цель.',
    vfx: 'lightning', vfxPath: BOLT_SPRITE, classes: ['mage'],
  },
  'chain-lightning': {
    id: 'chain-lightning', name: 'Цепная молния', school: 'mage', tier: 3,
    manaCost: 11, target: 'aoe-enemies', effect: 'damage', basePower: 7,
    description: 'Молния прыгает между всеми врагами в строю.',
    vfx: 'lightning', vfxPath: BOLT_SPRITE, classes: ['mage'],
  },
  meteor: {
    id: 'meteor', name: 'Метеор', school: 'mage', tier: 3,
    manaCost: 14, target: 'aoe-enemies', effect: 'damage', basePower: 12,
    description: 'Пылающая глыба обрушивается на весь вражеский отряд.',
    vfx: 'fireball', vfxPath: FIRE_SPRITE, classes: ['mage'],
  },
  disintegrate: {
    id: 'disintegrate', name: 'Распад', school: 'mage', tier: 3,
    manaCost: 15, target: 'enemy', effect: 'damage', basePower: 20,
    description: 'Луч аннигиляции — сокрушительный урон по одной цели.',
    vfx: 'lightning', vfxPath: BOLT_SPRITE, classes: ['mage'],
  },

  // ── CLERIC ────────────────────────────────────────────────────────────────
  'cure-light-wounds': {
    id: 'cure-light-wounds', name: 'Лечение лёгких ран', school: 'cleric', tier: 1,
    manaCost: 4, target: 'ally', effect: 'heal', basePower: 8,
    description: 'Восстанавливает HP одному союзнику.',
    vfx: 'heal', vfxPath: HEAL_SPRITE, classes: ['cleric'],
  },
  bless: {
    id: 'bless', name: 'Благословение', school: 'cleric', tier: 1,
    manaCost: 5, target: 'all-allies', effect: 'buff-attack', basePower: 0,
    description: 'Вся партия бьёт точнее и сильнее на 3 раунда (+2 к атаке).',
    vfx: 'heal', vfxPath: HEAL_SPRITE, classes: ['cleric'],
    buffAttack: 2, duration: 3,
  },
  smite: {
    id: 'smite', name: 'Кара', school: 'cleric', tier: 1,
    manaCost: 4, target: 'enemy', effect: 'damage', basePower: 6,
    description: 'Удар священной силы по одному врагу.',
    vfx: 'arrow', vfxPath: ARROW_SPRITE, classes: ['cleric'],
  },
  'cure-wounds': {
    id: 'cure-wounds', name: 'Лечение ран', school: 'cleric', tier: 2,
    manaCost: 7, target: 'ally', effect: 'heal', basePower: 16,
    description: 'Существенное исцеление одного союзника.',
    vfx: 'heal', vfxPath: HEAL_SPRITE, classes: ['cleric'],
  },
  'shield-of-faith': {
    id: 'shield-of-faith', name: 'Щит веры', school: 'cleric', tier: 2,
    manaCost: 6, target: 'ally', effect: 'shield', basePower: 12,
    description: 'Окутывает союзника барьером, поглощающим урон.',
    vfx: 'heal', vfxPath: HEAL_SPRITE, classes: ['cleric'],
  },
  'holy-bolt': {
    id: 'holy-bolt', name: 'Священный разряд', school: 'cleric', tier: 2,
    manaCost: 7, target: 'enemy', effect: 'damage', basePower: 9,
    description: 'Луч света жжёт врага — особенно нежить. Может оглушить.',
    vfx: 'lightning', vfxPath: BOLT_SPRITE, classes: ['cleric'],
    rider: { status: 'stun', chance: 0.2, turns: 1 },
  },
  'prayer-of-healing': {
    id: 'prayer-of-healing', name: 'Молитва исцеления', school: 'cleric', tier: 2,
    manaCost: 10, target: 'all-allies', effect: 'heal-all', basePower: 10,
    description: 'Восстанавливает HP всей живой партии.',
    vfx: 'heal', vfxPath: HEAL_SPRITE, classes: ['cleric'],
  },
  sanctuary: {
    id: 'sanctuary', name: 'Святилище', school: 'cleric', tier: 3,
    manaCost: 13, target: 'all-allies', effect: 'shield', basePower: 14,
    description: 'Барьер веры окутывает всю партию.',
    vfx: 'heal', vfxPath: HEAL_SPRITE, classes: ['cleric'],
  },
  'greater-heal': {
    id: 'greater-heal', name: 'Великое исцеление', school: 'cleric', tier: 3,
    manaCost: 12, target: 'ally', effect: 'heal', basePower: 30,
    description: 'Мощное исцеление, поднимающее союзника почти из любого состояния.',
    vfx: 'heal', vfxPath: HEAL_SPRITE, classes: ['cleric'],
  },
  resurrection: {
    id: 'resurrection', name: 'Воскрешение', school: 'cleric', tier: 3,
    manaCost: 16, target: 'dead-ally', effect: 'revive', basePower: 24,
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

/** All spell ids learnable by a class (used by scrolls / level-up offers). */
export function spellsForClass(classId: ClassId): SpellId[] {
  return (Object.keys(SPELLS) as SpellId[]).filter((id) => SPELLS[id].classes.includes(classId));
}

/** Spell-power bonus from the caster's casting stat: floor(stat / 4).
 *  Mirrors STR/4 for melee. */
export function castBonus(castStat: number): number {
  return Math.floor(castStat / 4);
}

/** Roll spell effect. `casterPower` is the value of the caster's casting
 *  attribute (INT for mages, FAITH for clerics) plus focus spell-power. */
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
