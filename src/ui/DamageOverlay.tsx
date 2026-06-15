/**
 * Always-on hero-damage feedback: floating numbers over the party portraits,
 * a severity-scaled screen vignette, and a KO banner. Works in and out of
 * combat (combat hits, traps, future hazards) — fed by state.damageFx.
 */
import { useGame } from '../engine/state';
import { useSettings } from '../engine/settings';
import { DTYPE_COLOR, type DamageFx } from '../combat/damage';

function portraitCenter(partyIdx: number): { x: number; y: number } {
  const cards = document.querySelectorAll('.party-hud .member-card');
  const card = cards[partyIdx] as HTMLElement | undefined;
  const frame = card?.querySelector('.member-frame') as HTMLElement | undefined;
  if (frame) {
    const r = frame.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height * 0.42 };
  }
  return { x: window.innerWidth / 2, y: window.innerHeight - 200 };
}

function DamageNumber({ fx }: { fx: DamageFx }) {
  const { x, y } = portraitCenter(fx.partyIdx);
  const size = fx.crit ? 34 : 20 + fx.severity * 16;
  return (
    <div
      className={`dmg-num${fx.crit ? ' crit' : ''}`}
      style={{ left: x, top: y, color: DTYPE_COLOR[fx.dtype], fontSize: size }}
    >
      {fx.crit ? `−${fx.amount} КРИТ!` : `−${fx.amount}`}
    </div>
  );
}

export function DamageOverlay() {
  const damageFx = useGame((s) => s.damageFx);
  const showNumbers = useSettings((s) => s.damageNumbers);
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
      {showNumbers && damageFx.map((d) => (
        <DamageNumber key={d.id} fx={d} />
      ))}
      {ko && <div key={`ko-${ko.id}`} className="dmg-ko-banner">{ko.name} без сознания</div>}
    </>
  );
}
