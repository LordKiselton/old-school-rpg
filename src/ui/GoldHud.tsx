import { useEffect, useState } from 'react';
import { useGame } from '../engine/state';
import { goldCount } from '../data/items';

const GAIN_FLASH_MS = 1400;

export function GoldHud() {
  const inventory = useGame((s) => s.inventory);
  const gold = goldCount(inventory);
  const lastGoldGainAt = useGame((s) => s.lastGoldGainAt);
  const lastGoldGainAmount = useGame((s) => s.lastGoldGainAmount);
  const party = useGame((s) => s.party);
  const [gainKey, setGainKey] = useState<number | null>(null);

  useEffect(() => {
    if (lastGoldGainAt == null) return;
    setGainKey(lastGoldGainAt);
    const t = setTimeout(() => setGainKey(null), GAIN_FLASH_MS);
    return () => clearTimeout(t);
  }, [lastGoldGainAt]);

  if (!party) return null;

  return (
    <div className={`gold-hud${gainKey != null ? ' gaining' : ''}`}>
      <span className="gold-icon">★</span>
      <span className="gold-value">{gold}</span>
      {gainKey != null && (
        <span key={gainKey} className="gold-gain">
          +{lastGoldGainAmount}
        </span>
      )}
    </div>
  );
}
