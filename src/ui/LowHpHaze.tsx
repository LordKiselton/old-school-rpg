import { useGame } from '../engine/state';

const THRESHOLD = 0.25;

export function LowHpHaze() {
  const party = useGame((s) => s.party);
  if (!party) return null;
  const aliveRatios = party
    .filter((c) => c.status !== 'dead' && c.hpMax > 0)
    .map((c) => c.hp / c.hpMax);
  if (aliveRatios.length === 0) return null;
  const lowest = Math.min(...aliveRatios);
  if (lowest >= THRESHOLD || lowest <= 0) return null;

  const intensity = (THRESHOLD - lowest) / THRESHOLD;
  return <div className="low-hp-haze" style={{ opacity: intensity * 0.7 }} />;
}
