/**
 * Reference ("recommended") party — a fixed, balanced 4-hero roster the player
 * can start with instead of rolling their own. Crucially it is ALSO the
 * canonical party the balance simulator (sim/balance.ts) tunes the first
 * dungeon against, so game and balancer share one source of truth.
 *
 * Later dungeons get their own reference parties (higher level / better gear);
 * this one is the "fresh L1, starting kit" baseline.
 */
import {
  makeCharacter,
  withStarterGear,
  type Character,
  type CharacterDraft,
} from '../party/character';

export const REFERENCE_PARTY_DRAFTS: CharacterDraft[] = [
  {
    name: 'Альрик',
    classId: 'knight',
    gender: 'm',
    portraitId: 0,
    attributes: { str: 14, int: 8, dex: 11, con: 13, faith: 9 },
  },
  {
    name: 'Майя',
    classId: 'mage',
    gender: 'f',
    portraitId: 0,
    attributes: { str: 8, int: 15, dex: 12, con: 9, faith: 8 },
  },
  {
    name: 'Рейн',
    classId: 'rogue',
    gender: 'm',
    portraitId: 0,
    attributes: { str: 11, int: 9, dex: 15, con: 11, faith: 8 },
  },
  {
    name: 'Лира',
    classId: 'cleric',
    gender: 'f',
    portraitId: 0,
    attributes: { str: 11, int: 9, dex: 10, con: 12, faith: 14 },
  },
];

/** Build the reference party as fully-equipped Characters (starter kit). */
export function buildReferenceParty(): Character[] {
  return REFERENCE_PARTY_DRAFTS.map((d) => withStarterGear(makeCharacter(d)));
}
