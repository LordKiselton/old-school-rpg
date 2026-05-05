import { useEffect, useState } from 'react';
import { useGame } from '../engine/state';

export function LevelUpToast() {
  const lastLevelUpAt = useGame((s) => s.lastLevelUpAt);
  const lastLevelUpName = useGame((s) => s.lastLevelUpName);
  const lastLevelUpLevel = useGame((s) => s.lastLevelUpLevel);
  const scene = useGame((s) => s.scene);
  const [visibleKey, setVisibleKey] = useState<number | null>(null);

  useEffect(() => {
    if (lastLevelUpAt == null) return;
    setVisibleKey(lastLevelUpAt);
    const t = setTimeout(() => setVisibleKey(null), 2800);
    return () => clearTimeout(t);
  }, [lastLevelUpAt]);

  // During combat, the haul modal shows promotions explicitly — avoid
  // double-feedback. The combat-log line still narrates each promo.
  if (scene === 'combat') return null;
  if (visibleKey == null || !lastLevelUpName) return null;

  return (
    <div key={visibleKey} className="levelup-toast">
      {lastLevelUpName} получает уровень {lastLevelUpLevel}!
    </div>
  );
}
