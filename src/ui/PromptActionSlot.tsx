/**
 * Prompt action row. Mount only when the action belongs to this object state;
 * parents still disable “unavailable right now” (no key, no rogue) in place.
 */
import type { ReactNode } from 'react';

export function PromptActionSlot({
  children,
  when = true,
}: {
  children: ReactNode;
  /** False = action is not part of this prompt’s set (hidden, no reserved gap). */
  when?: boolean;
}) {
  if (!when) return null;
  return <div className="door-btn-slot">{children}</div>;
}
