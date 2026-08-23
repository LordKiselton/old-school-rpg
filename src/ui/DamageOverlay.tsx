/**
 * Hero-damage screen feedback: KO banner only (portrait flash + floaters elsewhere).
 * fed by state.damageFx. Works in and out of combat (combat hits, traps).
 */
import { useGame } from '../engine/state';

export function DamageOverlay() {
  const damageFx = useGame((s) => s.damageFx);
  if (damageFx.length === 0) return null;

  const ko = damageFx.find((d) => d.ko);
  if (!ko) return null;

  return <div key={`ko-${ko.id}`} className="dmg-ko-banner">{ko.name} без сознания</div>;
}
