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
