/**
 * Dice expressions — the unified XdY+Z damage/heal currency. Every weapon,
 * spell, monster attack and trap rolls one of these, so numbers stay
 * consistent and readable ("2d6+3").
 */
export interface Dice {
  /** Number of dice. */
  n: number;
  /** Sides per die. */
  d: number;
  /** Flat modifier (Z). Optional, defaults 0. */
  bonus?: number;
}

function rollOne(sides: number): number {
  return Math.floor(Math.random() * sides) + 1;
}

/** Roll a dice expression. On a crit the DICE are rolled twice (D&D-style);
 *  the flat bonus is added once. */
export function rollDice(dice: Dice, crit = false): number {
  const count = dice.n * (crit ? 2 : 1);
  let sum = dice.bonus ?? 0;
  for (let i = 0; i < count; i++) sum += rollOne(dice.d);
  return sum;
}

/** Average value of a dice expression (for UI comparison / balance math). */
export function avgDice(dice: Dice, crit = false): number {
  const count = dice.n * (crit ? 2 : 1);
  return count * (dice.d + 1) / 2 + (dice.bonus ?? 0);
}

/** Human-readable "2d6+3" / "1d8" / "1d8-1". */
export function formatDice(dice: Dice): string {
  const base = `${dice.n}d${dice.d}`;
  const b = dice.bonus ?? 0;
  if (b > 0) return `${base}+${b}`;
  if (b < 0) return `${base}${b}`;
  return base;
}

/** Combine a base dice with extra flat bonus (e.g. stat modifier Z). */
export function withBonus(dice: Dice, extra: number): Dice {
  return { n: dice.n, d: dice.d, bonus: (dice.bonus ?? 0) + extra };
}
