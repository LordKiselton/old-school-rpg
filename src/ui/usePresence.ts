import { useEffect, useRef, useState } from 'react';

/** Exit-animation duration for prompt/dialogue overlays. Must match the CSS
 *  `.overlay-root.out` animation durations. */
export const OVERLAY_EXIT_MS = 160;

/** Exit duration for HUD chrome swap (nav ↔ combat). Match `ui-pop-out`. */
export const UI_POP_EXIT_MS = 130;

/**
 * Keeps a value (and thus its rendered content) alive through an exit
 * animation. While `value` is set the hook reports it with phase 'in'; when
 * `value` clears it holds the LAST value for `exitMs` (phase 'out') before
 * dropping it — so a self-gating modal (returns null when its state clears) can
 * still animate its close. Render with the returned `shown`, not the raw state.
 */
export function usePresence<T>(
  value: T | null | undefined,
  exitMs: number,
): { shown: T | null; phase: 'in' | 'out' } {
  const [shown, setShown] = useState<T | null>(value ?? null);
  const [phase, setPhase] = useState<'in' | 'out'>('in');
  const timer = useRef(0);

  useEffect(() => {
    window.clearTimeout(timer.current);
    if (value != null) {
      setShown(value);
      setPhase('in');
    } else if (shown != null) {
      setPhase('out');
      timer.current = window.setTimeout(() => setShown(null), exitMs);
    }
    return () => window.clearTimeout(timer.current);
  }, [value, shown, exitMs]);

  return { shown, phase };
}
