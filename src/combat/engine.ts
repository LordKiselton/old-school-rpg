import type { Character } from '../party/character';
import { effectiveStats, meleeDamageTypeOf } from '../party/character';
import type { Enemy } from '../world/enemy';
import type { CombatantRef } from './types';
import type { DamageType } from './damage';
import { type Dice, rollDice } from './dice';
import { ENEMIES } from '../data/enemies';

export function rollD(sides: number): number {
  return Math.floor(Math.random() * sides) + 1;
}

/** Effective DEX — drives DODGE and initiative for everyone. */
export function getDex(c: Character | Enemy): number {
  return 'attributes' in c ? effectiveStats(c).dexValue : c.dex;
}

/** The stat that governs an attacker's accuracy & crit — the weapon's scaling
 *  stat for heroes (STR / DEX), DEX for monsters. De-overloads DEX so a
 *  strength fighter hits & crits off STR. */
function getAccuracyStat(c: Character | Enemy): number {
  return 'attributes' in c ? effectiveStats(c).scalingValue : c.dex;
}

/** Flat to-hit bonus beyond the accuracy stat (monsters' `accuracy`). */
export function getAccuracy(c: Character | Enemy): number {
  return 'attributes' in c ? 0 : c.accuracy;
}

/** Threshold an attacker's roll must EXCEED to hit. */
export const HIT_BASE = 7;

/** Crit chance (%), capped. Scales with the attacker's accuracy stat (STR/DEX
 *  for the weapon). Heroes crit a touch more than monsters. */
export const CRIT_CAP = 50;
export function getCritChance(c: Character | Enemy): number {
  const stat = getAccuracyStat(c);
  const pct = 'attributes' in c ? 5 + Math.floor(stat / 3) : 3 + Math.floor(c.dex / 4);
  return Math.min(CRIT_CAP, pct);
}

/** Probability (0-1) that `attacker` lands a blow on `target`, mirroring the
 *  roll in `rollAttack`: a nat 1 always misses and a nat 20 always hits, so the
 *  result is clamped to [5%, 95%]. Defending changes mitigation, not to-hit, so
 *  it isn't a factor here. Used by the UI to show the player their odds. */
export function hitChance(attacker: Character | Enemy, target: Character | Enemy): number {
  const atkMod = Math.floor(getAccuracyStat(attacker) / 2) + getAccuracy(attacker);
  const dodge = HIT_BASE + Math.floor(getDex(target) / 2);
  // By formula, faces f in 2..19 hit when f + atkMod > dodge → f ≥ dodge−atkMod+1.
  // Face 20 always hits, face 1 always misses (the 5% floor/ceiling).
  const lo = Math.max(2, dodge - atkMod + 1);
  const midFaces = lo > 19 ? 0 : 20 - lo;
  return (1 + midFaces) / 20;
}

/** The melee damage dice a combatant rolls. Heroes from their main-hand
 *  weapon (+ stat Z); enemies from their def. */
export function getDamageDice(c: Character | Enemy): Dice {
  if ('attributes' in c) return effectiveStats(c).meleeDamage;
  return c.damageOverride ?? ENEMIES[c.type].damage;
}

export function getDefense(c: Character | Enemy, defending: boolean): number {
  let base: number;
  if ('attributes' in c) {
    base = effectiveStats(c).defense + (c.defBuff?.amount ?? 0);
  } else {
    base = c.defense + c.guardBonus + c.tempDefenseMod;
  }
  return defending ? base * 2 : base;
}

export interface AttackOutcome {
  miss: boolean;
  /** Raw damage BEFORE the target's resistance is applied (callers apply it,
   *  since hero/enemy damage flows through different sinks). */
  damage: number;
  crit: boolean;
  /** Physical sub-type of this strike (slashing/piercing/bludgeoning…). */
  dtype: DamageType;
}

/** The melee damage sub-type a combatant deals. Heroes inherit it from their
 *  weapon; enemies from their def (`meleeType`), defaulting to neutral physical. */
export function meleeDamageType(c: Character | Enemy): DamageType {
  return 'attributes' in c ? meleeDamageTypeOf(c) : ENEMIES[c.type].meleeType ?? 'physical';
}

/** Target's resistance (%) to a damage type. Heroes from worn gear (+ base),
 *  enemies from their def. Absent = 0 (normal). */
export function getResist(target: Character | Enemy, dtype: DamageType): number {
  if ('attributes' in target) return effectiveStats(target).resists[dtype] ?? 0;
  const def = ENEMIES[target.type];
  const base = target.resistsOverride?.[dtype] ?? def.resists?.[dtype] ?? 0;
  const shell = !target.shellBroken ? def.shell?.resistsWhileIntact[dtype] ?? 0 : 0;
  return base + shell;
}

export interface AttackOpts {
  /** Override the attacker's damage dice (e.g. off-hand weapon). */
  damageOverride?: Dice;
  /** Final-damage multiplier (e.g. 0.5 for a golem's sweeping blow). */
  damageMult?: number;
  /** Override the strike's damage type. */
  dtype?: DamageType;
  /** Skip physical defense subtraction. */
  ignoreDefense?: boolean;
  /** Extra flat to-hit (rogue mark, etc.). */
  accuracyBonus?: number;
  /** Extra flat damage on a landed hit (rogue mark, etc.). */
  damageBonus?: number;
}

export function rollAttack(
  attacker: Character | Enemy,
  target: Character | Enemy,
  targetDefending: boolean,
  opts: AttackOpts = {},
): AttackOutcome {
  // Hit = d20 + atkStat/2 + accuracy vs (HIT_BASE + tgtDEX/2). Lower base →
  // fewer whiffs (equal-stat hit ≈ (20-HIT_BASE)/20). Tuned to keep the game
  // from feeling miss-spammy while DEX still matters.
  const dtype = opts.dtype ?? meleeDamageType(attacker);
  // Accuracy scales off the attacker's weapon stat (halved → smooth, no wall);
  // dodge off the target's DEX (halved likewise).
  const d20 = rollD(20);
  const hitRoll = d20
    + Math.floor(getAccuracyStat(attacker) / 2)
    + getAccuracy(attacker)
    + (opts.accuracyBonus ?? 0);
  const dodge = HIT_BASE + Math.floor(getDex(target) / 2);
  // D&D swing rule: a natural 1 ALWAYS misses (no sure thing), a natural 20
  // ALWAYS hits AND crits (no hopeless attack) — a 5% floor/ceiling on top of
  // the stat math, for drama and against whiff-walls.
  const autoMiss = d20 === 1;
  const autoHit = d20 === 20;
  if (autoMiss || (!autoHit && hitRoll <= dodge)) {
    return { miss: true, damage: 0, crit: false, dtype };
  }
  // Crit: a nat 20 always crits; otherwise its own stat-based d100 roll. On a
  // crit the damage DICE roll twice.
  const crit = autoHit || rollD(100) <= getCritChance(attacker);
  const dice = opts.damageOverride ?? getDamageDice(attacker);
  const ignoreDefense = opts.ignoreDefense
    ?? (!('attributes' in attacker) && !!ENEMIES[attacker.type].ignoreDefense);
  const def = ignoreDefense ? 0 : getDefense(target, targetDefending);
  let damage = Math.max(1, rollDice(dice, crit) - def);
  if (opts.damageBonus) damage = Math.max(1, damage + opts.damageBonus);
  if (opts.damageMult != null) damage = Math.max(1, Math.floor(damage * opts.damageMult));
  // NOTE: elemental/physical RESISTANCE is applied by the caller (damageHero /
  // damageEnemyTyped), not here — so `damage` is the pre-resist raw value.
  return { miss: false, damage, crit, dtype };
}

/** Highest non-stacking mana tax among living enemies (flying-eye aura). */
export function activeManaTax(enemies: Enemy[]): number {
  let tax = 0;
  for (const e of enemies) {
    if (e.hp <= 0) continue;
    const t = ENEMIES[e.type].manaTax ?? 0;
    if (t > tax) tax = t;
  }
  return tax;
}

/** Initiative options. `enemiesFirst` forces all enemies ahead of all heroes
 *  (an ambush — the party was caught off guard and the foes get the jump). */
export interface InitMods {
  hero?: number;
  enemy?: number;
  enemiesFirst?: boolean;
}

/** D&D-style initiative: each combatant rolls d20 + DEX (+ side modifier), and
 *  acts in descending order. The roll adds variance — a fast enemy can beat a
 *  slow hero. On an ambush (`enemiesFirst`) the enemies are ordered ahead of
 *  the whole party so they reliably strike first. */
export function buildTurnOrder(
  party: Character[],
  enemies: Enemy[],
  mods: InitMods = {},
): CombatantRef[] {
  const hMod = mods.hero ?? 0;
  const eMod = mods.enemy ?? 0;
  const all: { ref: CombatantRef; init: number; tiebreaker: number }[] = [];
  for (const c of party) {
    all.push({
      ref: { kind: 'hero', id: c.id },
      init: rollD(20) + Math.floor(getDex(c) / 2) + hMod,
      tiebreaker: Math.random(),
    });
  }
  for (const e of enemies) {
    all.push({
      ref: { kind: 'enemy', id: e.id },
      init: rollD(20) + Math.floor(e.dex / 2) + eMod,
      tiebreaker: Math.random(),
    });
  }
  all.sort((a, b) => {
    if (mods.enemiesFirst) {
      const ak = a.ref.kind === 'enemy' ? 0 : 1;
      const bk = b.ref.kind === 'enemy' ? 0 : 1;
      if (ak !== bk) return ak - bk; // all enemies before all heroes
    }
    return b.init - a.init || a.tiebreaker - b.tiebreaker;
  });
  return all.map((x) => x.ref);
}

export function isAlive(c: Character | Enemy): boolean {
  if ('attributes' in c) return c.status === 'ok';
  return c.hp > 0;
}

/** Default melee enemy targeting: any conscious hero is fair game (the
 *  front/back row mechanic was removed — everyone can hit everyone). The more
 *  hurt a hero is the likelier it's targeted, so attacks spread around while
 *  still pressuring the wounded. */
export function pickEnemyTarget(party: Character[]): Character | null {
  const pool = party.filter((c) => c.status === 'ok');
  if (pool.length === 0) return null;
  // Weighted random: every hero is a candidate, but the more hurt a hero
  // is the likelier it's targeted. Spreads attacks around (no deterministic
  // dog-piling on one low-HP hero) while still pressuring the wounded.
  const weights = pool.map((c) => 1 + (1 - c.hp / c.hpMax) * 2);
  const total = weights.reduce((s, w) => s + w, 0);
  let r = Math.random() * total;
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i];
    if (r <= 0) return pool[i];
  }
  return pool[pool.length - 1];
}
