/**
 * Hero-damage screen feedback: a severity-scaled red vignette + a KO banner,
 * fed by state.damageFx. Works in and out of combat (combat hits, traps).
 * The floating numbers themselves are rendered by the unified FloatersOverlay.
 */
import { useGame } from '../engine/state';

export function DamageOverlay() {
  const damageFx = useGame((s) => s.damageFx);
  if (damageFx.length === 0) return null;

  const latest = damageFx[damageFx.length - 1];
  const maxSev = damageFx.reduce((m, d) => Math.max(m, d.severity), 0);
  const anyKo = damageFx.some((d) => d.ko);
  const ko = damageFx.find((d) => d.ko);

  return (
    <>
      <div
        key={latest.id}
        className="dmg-vignette"
        style={{ ['--dmg-mag' as string]: anyKo ? 1 : Math.max(0.35, maxSev) }}
      />
      {ko && <div key={`ko-${ko.id}`} className="dmg-ko-banner">{ko.name} без сознания</div>}
    </>
  );
}
