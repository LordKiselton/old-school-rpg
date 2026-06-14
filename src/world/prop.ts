import type { PropType } from '../data/props';

export interface Prop {
  id: string;
  type: PropType;
  x: number;
  y: number;
  opened?: boolean;
  /** Chest is locked — needs a rogue's lockpick (DEX check) to open. */
  locked?: boolean;
  /** Chest is trapped — needs disarming, or it bites when opened. */
  trapped?: boolean;
  /** Trap has been disarmed (or already sprung) — safe to open. */
  disarmed?: boolean;
  /** A botched lockpick jammed the lock — the chest can never be opened. */
  lockBroken?: boolean;
}

export interface PropInit {
  locked?: boolean;
  trapped?: boolean;
}

export function makeProp(type: PropType, x: number, y: number, init?: PropInit): Prop {
  return {
    id: Math.random().toString(36).slice(2, 10),
    type,
    x,
    y,
    opened: type === 'chest' ? false : undefined,
    locked: type === 'chest' ? init?.locked : undefined,
    trapped: type === 'chest' ? init?.trapped : undefined,
    disarmed: false,
  };
}
