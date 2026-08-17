/** Class combat skills that replace Defend (mage Inspect is separate).
 *  Balance knobs live here — GDD §5 class actions. */
import type { Character } from '../party/character';

/** Rogue «Метка»: party hits this foe easier / harder for N rounds. */
export const MARK_TURNS = 2;
/** Flat added to d20 to-hit vs the marked foe. */
export const MARK_HIT_BONUS = 3;
/** Flat damage added after defense on a landed hit vs the mark. */
export const MARK_DAMAGE_BONUS = 2;

export function heroHasCleanableAilment(c: Character): boolean {
  if (c.status === 'dead') return false;
  if (c.poison && c.poison.turns > 0) return true;
  if (c.stunned > 0) return true;
  if (c.forcedDefend) return true;
  if (c.atkBuff && c.atkBuff.amount < 0 && c.atkBuff.turns > 0) return true;
  if (c.defBuff && c.defBuff.amount < 0 && c.defBuff.turns > 0) return true;
  return false;
}

/** Apply a curse onto the shared atkBuff slot without wiping a blessing.
 *  A positive buff is reduced by the curse; leftover blessing keeps its
 *  duration. If the curse overshoots, the remainder is a debuff for `curseTurns`. */
export function mergeCurseIntoAtkBuff(
  existing: { amount: number; turns: number } | null | undefined,
  curseAmount: number,
  curseTurns: number,
): { amount: number; turns: number } | null {
  if (existing && existing.turns > 0 && existing.amount > 0) {
    const net = existing.amount + curseAmount;
    if (net === 0) return null;
    if (net > 0) return { amount: net, turns: existing.turns };
    return { amount: net, turns: curseTurns };
  }
  return { amount: curseAmount, turns: curseTurns };
}

/** Strip combat ailments / debuffs. Returns which labels were cleared. */
export function applyCleanse(c: Character): { next: Character; cleared: string[] } {
  const cleared: string[] = [];
  let next = { ...c };
  if (next.poison && next.poison.turns > 0) {
    cleared.push('яд');
    next = { ...next, poison: null };
  }
  if (next.stunned > 0) {
    cleared.push('оглушение');
    next = { ...next, stunned: 0 };
  }
  if (next.forcedDefend) {
    cleared.push('ужас');
    next = { ...next, forcedDefend: false };
  }
  if (next.atkBuff && next.atkBuff.amount < 0 && next.atkBuff.turns > 0) {
    cleared.push('слабость');
    next = { ...next, atkBuff: null };
  }
  if (next.defBuff && next.defBuff.amount < 0 && next.defBuff.turns > 0) {
    cleared.push('коррозия');
    next = { ...next, defBuff: null };
  }
  return { next, cleared };
}
