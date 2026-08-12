/** Curated hero portrait file ids per class × gender (see public/sprites/portraits/). */

import type { ClassId } from './classes';
import type { Gender } from '../party/character';

export const PORTRAIT_COUNT = 5;

/** Maps to `<class>-<gender>-<id>.png` — ids need not be consecutive. */
export const HERO_PORTRAITS: Record<ClassId, Record<Gender, readonly number[]>> = {
  knight: { m: [0, 4, 5, 6, 7], f: [0, 1, 4, 5, 7] },
  mage: { m: [0, 3, 4, 5, 6], f: [0, 1, 2, 4, 5] },
  rogue: { m: [0, 2, 4, 5, 7], f: [0, 1, 4, 5, 6] },
  cleric: { m: [0, 1, 3, 4, 7], f: [0, 1, 3, 4, 7] },
};

export function portraitOptions(classId: ClassId, gender: Gender): readonly number[] {
  return HERO_PORTRAITS[classId][gender];
}

export function defaultPortraitId(classId: ClassId, gender: Gender): number {
  return portraitOptions(classId, gender)[0] ?? 0;
}

/** Keep a saved/file id if still present; otherwise first option. */
export function normalizePortraitId(classId: ClassId, gender: Gender, portraitId: number): number {
  const opts = portraitOptions(classId, gender);
  return opts.includes(portraitId) ? portraitId : defaultPortraitId(classId, gender);
}
