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
export const LOCK_DC = 16;
export const TRAP_DC = 19;
export const TRAP_DAMAGE = 10;
// Brute-force a chest open / bash a door (STR check). Forgiving DC — it's a
// fallback so a chest/door is never permanently lost, just costly (the trap
// still bites if you smash a chest without disarming).
export const FORCE_DC = 13;
// Picking a door lock is a touch easier than a treasure chest's.
export const DOOR_LOCK_DC = 15;

/** Rough success odds (%) of `statValue` against `dc`, for UI hints. */
export function successChance(statValue: number, dc: number): number {
  // Need d20 >= dc - stat; also nat-20 always, nat-1 never.
  const need = dc - statValue;
  let faces = 20 - (need - 1); // rolls that meet/exceed `need`
  faces = Math.max(1, Math.min(19, faces)); // nat20 always wins, nat1 always loses
  return Math.round((faces / 20) * 100);
}
