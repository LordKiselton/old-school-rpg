import type { ReactNode } from 'react';

export type ToastVariant = 'loot' | 'rest' | 'levelup' | 'quest' | 'quest-fail';

/** Unified event notification. All toasts share one shape & animation; the
 *  variant drives a distinct accent colour + icon so the event type reads at
 *  a glance. */
export function Toast({
  variant,
  icon,
  k,
  children,
}: {
  variant: ToastVariant;
  icon: string;
  k: number;
  children: ReactNode;
}) {
  return (
    <div key={k} className={`toast toast--${variant}`}>
      <span className="toast-icon">{icon}</span>
      <span className="toast-text">{children}</span>
    </div>
  );
}

export const TOAST_MS = 4500;
