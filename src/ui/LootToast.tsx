import { useEffect, useState } from 'react';
import { useGame } from '../engine/state';
import { Toast, TOAST_MS } from './Toast';

export function LootToast() {
  const lastLootAt = useGame((s) => s.lastLootAt);
  const lastLootSummary = useGame((s) => s.lastLootSummary);
  const scene = useGame((s) => s.scene);
  const [visibleKey, setVisibleKey] = useState<number | null>(null);

  useEffect(() => {
    if (lastLootAt == null) return;
    setVisibleKey(lastLootAt);
    const t = setTimeout(() => setVisibleKey(null), TOAST_MS);
    return () => clearTimeout(t);
  }, [lastLootAt]);

  // Suppressed during combat — combat-end modal carries the loot summary,
  // and combat-log shows individual drops as they happen.
  if (scene === 'combat') return null;
  if (visibleKey == null || !lastLootSummary) return null;

  return (
    <Toast variant="loot" icon="✦" k={visibleKey}>
      Найдено: {lastLootSummary}
    </Toast>
  );
}
