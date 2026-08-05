import type { Character } from '../party/character';

/** A non-combat skill check: d20 + attribute vs difficulty (DC).
 *  Nat 1 always fails (fumble); nat 20 always succeeds (crit). */
export interface SkillRoll {
  d20: number;
  total: number;
  success: boolean;
  crit: boolean;
  fumble: boolean;
}

export function rollSkill(statValue: number, dc: number): SkillRoll {
  const d20 = Math.floor(Math.random() * 20) + 1;
  const total = d20 + statValue;
  const fumble = d20 === 1;
  const crit = d20 === 20;
  const success = crit || (!fumble && total >= dc);
  return { d20, total, success, crit, fumble };
}

/** UI payload for the in-modal skill-check strip (doors / chests). */
export type SkillStatLabel = 'ЛОВ' | 'СИЛ';

/** Which world effect to apply after the strip reveal finishes. */
export type SkillCheckAction =
  | 'pickLock'
  | 'disarmTrap'
  | 'forceChest'
  | 'pickDoorLock'
  | 'bashDoor';

export interface SkillCheckResult {
  ok: boolean;
  /** Short consequence shown after the formula, e.g. «замок открыт». */
  outcome: string;
  /** Present when a d20 was actually rolled. */
  check?: {
    d20: number;
    stat: number;
    total: number;
    dc: number;
    statLabel: SkillStatLabel;
    crit: boolean;
    fumble: boolean;
  };
  /** Set when the roll is valid — resolve after the UI reveal. */
  action?: SkillCheckAction;
  propId?: string;
}

export function skillCheckResult(
  roll: SkillRoll,
  stat: number,
  dc: number,
  statLabel: SkillStatLabel,
  outcomeOk: string,
  outcomeFail: string,
  action: SkillCheckAction,
  propId: string,
): SkillCheckResult {
  return {
    ok: roll.success,
    outcome: roll.success ? outcomeOk : outcomeFail,
    action,
    propId,
    check: {
      d20: roll.d20,
      stat,
      total: roll.total,
      dc,
      statLabel,
      crit: roll.crit,
      fumble: roll.fumble,
    },
  };
}

/** The living rogue with the highest DEX — locks & traps are a rogue class
 *  skill, so only rogues may attempt them. */
export function bestRogue(party: Character[]): Character | null {
  let best: Character | null = null;
  for (const c of party) {
    if (c.classId !== 'rogue' || c.status === 'dead') continue;
    if (!best || c.attributes.dex > best.attributes.dex) best = c;
  }
  return best;
}

/** The living character with the highest STR — brute force (smashing a chest
 *  or barging a door) is a feat of muscle, so knights excel but anyone strong
 *  may try. We pick the strongest living member regardless of class. */
export function bestBruiser(party: Character[]): Character | null {
  let best: Character | null = null;
  for (const c of party) {
    if (c.status === 'dead') continue;
    if (!best || c.attributes.str > best.attributes.str) best = c;
  }
  return best;
}

// Difficulty of dungeon locks/traps (tuned against raw DEX ~10-16).
// Starter rogue DEX 13 ≈ lock 65% / trap 55% / door 70% — fails should feel
// common; high DEX still climbs toward the 95% nat-1 ceiling.
export const LOCK_DC = 21;
export const TRAP_DC = 23;
// Brute-force a chest open / bash a door (STR check). Costly fallback —
// starter STR 13 ≈ 60%; not a free bypass for lockpicking.
export const FORCE_DC = 22;
// Picking a door lock — slightly easier than a treasure chest.
export const DOOR_LOCK_DC = 20;

/** Rough success odds (%) of `statValue` against `dc`, for UI hints. */
export function successChance(statValue: number, dc: number): number {
  // Need d20 >= dc - stat; also nat-20 always, nat-1 never.
  const need = dc - statValue;
  let faces = 20 - (need - 1); // rolls that meet/exceed `need`
  faces = Math.max(1, Math.min(19, faces)); // nat20 always wins, nat1 always loses
  return Math.round((faces / 20) * 100);
}
