import type { ClassId } from './classes';
import type { Attributes } from '../party/character';

const B = 10;

/** Recommended point-buy per class (6 points, base 10, min 8, max 16). */
export const CLASS_STAT_PRESETS: Record<ClassId, Attributes> = {
  knight: { str: 13, int: 10, dex: 11, con: 12, faith: 10 },
  mage: { str: 10, int: 14, dex: 12, con: 10, faith: 10 },
  rogue: { str: 11, int: 10, dex: 13, con: 12, faith: 10 },
  cleric: { str: 10, int: 10, dex: 10, con: 12, faith: 14 },
};

/** Dev-only: each preset must spend exactly 6 points above base. */
if (import.meta.env.DEV) {
  for (const attrs of Object.values(CLASS_STAT_PRESETS)) {
    const spent = (Object.values(attrs) as number[]).reduce((s, v) => s + (v - B), 0);
    if (spent !== 6) throw new Error(`Invalid stat preset: spent ${spent}, expected 6`);
  }
}
