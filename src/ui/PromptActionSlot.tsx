/**
 * Wraps a prompt action button so it enters/leaves with hud-slot ui-pop.
 */
import type { ReactNode } from 'react';
import { usePresence, UI_POP_EXIT_MS } from './usePresence';

export function PromptActionSlot({
  id,
  active,
  children,
}: {
  id: string;
  active: boolean;
  children: ReactNode;
}) {
  const { shown, phase } = usePresence(active ? id : null, UI_POP_EXIT_MS);
  if (!shown) return null;
  return <div className={`door-btn-slot hud-slot-${phase}`}>{children}</div>;
}
