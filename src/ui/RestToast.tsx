import { useEffect, useState } from 'react';
import { useGame } from '../engine/state';

export function RestToast() {
  const lastRestAt = useGame((s) => s.lastRestAt);
  const [visibleKey, setVisibleKey] = useState<number | null>(null);

  useEffect(() => {
    if (lastRestAt == null) return;
    setVisibleKey(lastRestAt);
    const t = setTimeout(() => setVisibleKey(null), 2400);
    return () => clearTimeout(t);
  }, [lastRestAt]);

  if (visibleKey == null) return null;

  return (
    <div key={visibleKey} className="rest-toast">
      Партия отдохнула. Игра сохранена.
    </div>
  );
}
