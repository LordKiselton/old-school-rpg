import type { DamageType } from './damage';
import { DTYPE_COLOR } from './damage';

/** A single floating combat number/text. ONE unified channel for everything
 *  that used to be split between hero `damageFx` numbers and combat `vfx`
 *  numbers — same model, style and anchoring for heroes and enemies, in and
 *  out of combat. */
export type FloaterKind = 'damage' | 'heal' | 'mana' | 'miss' | 'shield' | 'status';

export interface Floater {
  id: string;
  text: string;
  kind: FloaterKind;
  /** Damage sub-type (kind 'damage') — drives the colour. */
  dtype?: DamageType;
  crit?: boolean;
  target: { kind: 'hero'; partyIdx: number } | { kind: 'enemy'; enemyId: string };
  /** Stagger index for multi-hit on the SAME target (0 = first, 1 = off-hand …).
   *  Renders with a delay so the second number flies out after the first. */
  seq: number;
  t0: number;
}

export const FLOATER_DURATION = 900;
/** Delay between staggered numbers on the same target (off-hand swing, etc). */
export const FLOATER_SEQ_GAP = 230;

/** Total on-screen lifetime including its stagger delay. */
export function floaterLifetime(f: Floater): number {
  return FLOATER_DURATION + f.seq * FLOATER_SEQ_GAP;
}

const SEMANTIC_COLOR: Record<Exclude<FloaterKind, 'damage'>, string> = {
  heal: '#79c66b',
  mana: '#5aa9e6',
  miss: '#889aa8',
  shield: '#7fb3ff',
  status: '#e0b85a',
};

/** Display colour: damage by its type, everything else by semantic kind. */
export function floaterColor(f: Floater): string {
  if (f.kind === 'damage') return DTYPE_COLOR[f.dtype ?? 'physical'];
  return SEMANTIC_COLOR[f.kind];
}

let nextId = 1;
export function floaterId(): string {
  return `flt-${nextId++}`;
}
