/**
 * Shared combat action timing — lunge visual (projection) and damage/SFX
 * (state) must agree so hits land on the same frame the sprite connects.
 */
export const ACTION_END_MS = 750;

/** Fraction of lunge duration to snap to full extension (ease-out strike). */
export const LUNGE_STRIKE_FRAC = 0.22;
/** Hold at full extension — the hit "connects" here. */
export const LUNGE_HOLD_FRAC = 0.12;

/** When HP/floaters/hurt SFX apply — first frame of full lunge extension. */
export const ACTION_APPLY_MS = Math.round(ACTION_END_MS * LUNGE_STRIKE_FRAC);
