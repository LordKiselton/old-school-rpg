/** Damage types — drive floating-number colour, log wording, and resists.
 *  Physical sub-types (slashing/piercing/bludgeoning) plus six elements; the
 *  bare 'physical' is the neutral fallback (traps, unarmed). */
export type DamageType =
  | 'physical'
  | 'slashing'
  | 'piercing'
  | 'bludgeoning'
  | 'fire'
  | 'ice'
  | 'lightning'
  | 'dark'
  | 'light'
  | 'poison';

/** Per-type resistance map (percent). +ve reduces, −ve = vulnerability.
 *  Absent type = 0 (normal). */
export type Resists = Partial<Record<DamageType, number>>;

/** One hero-damage feedback event. Always-on (works in and out of combat):
 *  drives the floating number, the portrait flash, and the KO banner. */
export interface DamageFx {
  id: string;
  partyIdx: number;
  name: string;
  amount: number;
  dtype: DamageType;
  crit: boolean;
  /** amount / hpMax, clamped 0..1 — reserved for future severity scaling. */
  severity: number;
  /** This hit knocked the hero unconscious. */
  ko: boolean;
  t0: number;
}

export const DAMAGE_FX_MS = 950;

export const DTYPE_COLOR: Record<DamageType, string> = {
  physical: '#ff5a4a',
  slashing: '#ff5a4a',
  piercing: '#ff8a6a',
  bludgeoning: '#e0a060',
  fire: '#ff9a3a',
  ice: '#7ad0ff',
  lightning: '#ffe54a',
  dark: '#c98cff',
  light: '#ffe082',
  poison: '#82c882',
};

export const DTYPE_LABEL: Record<DamageType, string> = {
  physical: 'физический',
  slashing: 'режущий',
  piercing: 'колющий',
  bludgeoning: 'дробящий',
  fire: 'огонь',
  ice: 'лёд',
  lightning: 'электричество',
  dark: 'тьма',
  light: 'свет',
  poison: 'яд',
};

// ── Resist presets (authoring shorthand — see enemies/items data) ────────────
export const RESIST = 50;        // halves damage (×0.5)
export const STRONG_RESIST = 75; // ×0.25
export const IMMUNE = 100;       // ×0
export const WEAK = -50;         // ×1.5 (vulnerable)

/** Clamp a (possibly stacked) resist% into the allowed band. Positive caps at
 *  immunity (100); vulnerability floors at −100 (double damage). */
export function clampResist(pct: number): number {
  return Math.max(-100, Math.min(100, pct));
}

/** Damage multiplier from a resist%: 100 → ×0, 80 → ×0.2, 0 → ×1, −100 → ×2. */
export function resistMultiplier(pct: number): number {
  return Math.max(0, 1 - clampResist(pct) / 100);
}

/** How the hit landed relative to resist — for the combat log. */
export type ResistVerdict = 'immune' | 'resisted' | 'normal' | 'vulnerable';
export function resistVerdict(pct: number): ResistVerdict {
  const c = clampResist(pct);
  if (c >= 100) return 'immune';
  if (c > 0) return 'resisted';
  if (c < 0) return 'vulnerable';
  return 'normal';
}

/** Log suffix like " (огонь · сопротивление)" / " (дробящий · уязвимость!)".
 *  Empty for a plain, unmodified hit. */
export function resistSuffix(dtype: DamageType, pct: number): string {
  const v = resistVerdict(pct);
  const word =
    v === 'immune' ? 'иммунитет' :
    v === 'resisted' ? 'сопротивление' :
    v === 'vulnerable' ? 'уязвимость!' : null;
  // Only annotate when the hit was actually modified — keeps the log clean.
  if (!word) return '';
  return ` (${DTYPE_LABEL[dtype]} · ${word})`;
}

let _dmgId = 1;
export function damageFxId(): string {
  return `dfx-${_dmgId++}`;
}
