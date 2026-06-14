/** Damage types — drive the colour of floating numbers and (later) resists. */
export type DamageType = 'physical' | 'poison' | 'fire' | 'frost' | 'arcane' | 'holy';

/** One hero-damage feedback event. Always-on (works in and out of combat):
 *  drives the floating number, the screen vignette, and the portrait flash. */
export interface DamageFx {
  id: string;
  partyIdx: number;
  name: string;
  amount: number;
  dtype: DamageType;
  crit: boolean;
  /** amount / hpMax, clamped 0..1 — scales vignette & number size. */
  severity: number;
  /** This hit knocked the hero unconscious. */
  ko: boolean;
  t0: number;
}

export const DAMAGE_FX_MS = 950;

export const DTYPE_COLOR: Record<DamageType, string> = {
  physical: '#ff5a4a',
  poison: '#82c882',
  fire: '#ff9a3a',
  frost: '#7ad0ff',
  arcane: '#c98cff',
  holy: '#ffe082',
};

let _dmgId = 1;
export function damageFxId(): string {
  return `dfx-${_dmgId++}`;
}
