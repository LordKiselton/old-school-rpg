import type { Character } from '../party/character';
import { effectiveStats } from '../party/character';
import type { Enemy } from '../world/enemy';
import type { CombatantRef } from './types';

export function rollD(sides: number): number {
  return Math.floor(Math.random() * sides) + 1;
}

export function getDex(c: Character | Enemy): number {
  return 'attributes' in c ? c.attributes.dex : c.dex;
}

/** Flat to-hit bonus beyond DEX. Heroes rely on DEX alone; enemies add their
 *  `accuracy` so a slow bruiser still lands blows without dodging better. */
export function getAccuracy(c: Character | Enemy): number {
  return 'attributes' in c ? 0 : c.accuracy;
}

/** Threshold an attacker's (d20 + DEX + accuracy) must EXCEED to hit. */
export const HIT_BASE = 7;

/** Critical-hit chance (%), a separate roll from the d4 damage die. Scales
 *  with DEX; heroes crit a bit more than monsters. (Replaces the old "d4===4"
 *  = flat 25% which felt far too frequent.) */
export function getCritChance(c: Character | Enemy): number {
  const dex = getDex(c);
  return 'attributes' in c ? 5 + Math.floor(dex / 3) : 3 + Math.floor(dex / 4);
}

export function getAttack(c: Character | Enemy): number {
  if ('attributes' in c) {
    return effectiveStats(c).attack;
  }
  return c.attack;
}

export function getDefense(c: Character | Enemy, defending: boolean): number {
  let base: number;
  if ('attributes' in c) {
    base = effectiveStats(c).defense;
  } else {
    base = c.defense;
  }
  return defending ? base * 2 : base;
}

/** Flat physical damage reduction. Heroes get CON-based resist; enemies none. */
export function getPhysResist(c: Character | Enemy): number {
  return 'attributes' in c ? effectiveStats(c).physResist : 0;
}

export interface AttackOutcome {
  miss: boolean;
  damage: number;
  crit: boolean;
  d4: number;
}

export interface AttackOpts {
  /** Override the attacker's attack value (e.g. off-hand weapon). */
  attackOverride?: number;
  /** Final-damage multiplier (e.g. 0.6 for an off-hand swing). */
  damageMult?: number;
}

export function rollAttack(
  attacker: Character | Enemy,
  target: Character | Enemy,
  targetDefending: boolean,
  opts: AttackOpts = {},
): AttackOutcome {
  // Hit = d20 + atkDEX vs (HIT_BASE + tgtDEX). Lower base → fewer whiffs
  // (equal-DEX hit ≈ (20-HIT_BASE)/20). Tuned to keep the game from feeling
  // miss-spammy while DEX still matters.
  const hitRoll = rollD(20) + getDex(attacker) + getAccuracy(attacker);
  const dodge = HIT_BASE + getDex(target);
  if (hitRoll <= dodge) {
    return { miss: true, damage: 0, crit: false, d4: 0 };
  }
  const d4 = rollD(4);
  const atk = opts.attackOverride ?? getAttack(attacker);
  const def = getDefense(target, targetDefending);
  const resist = getPhysResist(target);
  let damage = Math.max(1, atk - def - resist + d4);
  // Crit is its own roll (DEX-based %), not "max damage die" — far rarer.
  const crit = rollD(100) <= getCritChance(attacker);
  if (crit) damage *= 2;
  if (opts.damageMult != null) damage = Math.max(1, Math.floor(damage * opts.damageMult));
  return { miss: false, damage, crit, d4 };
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
      init: rollD(20) + c.attributes.dex + hMod,
      tiebreaker: Math.random(),
    });
  }
  for (const e of enemies) {
    all.push({
      ref: { kind: 'enemy', id: e.id },
      init: rollD(20) + e.dex + eMod,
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

/** Default melee enemy targeting: prefer ALIVE FRONT-row heroes, fall back
 *  to back-row only if no front-row hero is conscious. Within the chosen
 *  row, target the lowest-HP hero (random tie-breaker).
 *  This is the front/back row protection mechanic — squishy back-row casters
 *  are shielded as long as a tank is up. */
export function pickEnemyTarget(party: Character[]): Character | null {
  const alive = party.filter((c) => c.status === 'ok');
  if (alive.length === 0) return null;
  const front = alive.filter((c) => c.row === 'front');
  const pool = front.length > 0 ? front : alive; // fallback: back-row exposed
  // Weighted random: every front hero is a candidate, but the more hurt a hero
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
