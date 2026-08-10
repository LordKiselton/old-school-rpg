/**
 * Fixed-height prompt action row. Buttons stay mounted; parents disable
 * unavailable actions so the stack never reflows or leaves empty gaps.
 */
import type { ReactNode } from 'react';

export function PromptActionSlot({ children }: { children: ReactNode }) {
  return <div className="door-btn-slot">{children}</div>;
}
