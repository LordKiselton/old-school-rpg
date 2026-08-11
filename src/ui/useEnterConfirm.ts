import { useEffect } from 'react';

/**
 * Fire `onConfirm` on Enter when a single-action modal is open.
 * Skips when typing in inputs; no-ops if disabled or handler is null.
 */
export function useEnterConfirm(
  onConfirm: (() => void) | null | undefined,
  enabled = true,
) {
  useEffect(() => {
    if (!enabled || !onConfirm) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' && e.key !== 'NumpadEnter') return;
      if (e.repeat) return;
      const t = e.target as HTMLElement | null;
      if (
        t &&
        (t.tagName === 'INPUT' ||
          t.tagName === 'TEXTAREA' ||
          t.tagName === 'SELECT' ||
          t.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      onConfirm();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onConfirm, enabled]);
}
