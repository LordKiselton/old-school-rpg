import { useEffect, useState } from 'react';
import { useGame } from '../engine/state';
import { Toast, TOAST_MS } from './Toast';

export function RestToast() {
  const lastRestAt = useGame((s) => s.lastRestAt);
  const [visibleKey, setVisibleKey] = useState<number | null>(null);

  useEffect(() => {
    if (lastRestAt == null) return;
    setVisibleKey(lastRestAt);
    const t = setTimeout(() => setVisibleKey(null), TOAST_MS);
    return () => clearTimeout(t);
  }, [lastRestAt]);

  if (visibleKey == null) return null;

  return (
    <Toast variant="rest" icon="☾" k={visibleKey}>
      Партия отдохнула. Игра сохранена.
    </Toast>
  );
}
