/**
 * Unified floating combat numbers — hero & enemy, in and out of combat. One
 * channel (`state.floaters`), one style. Numbers rise from the HP BAR (not the
 * portrait/sprite centre) so spell VFX over a target never hides them. Damage
 * is coloured by its type; heals/shields/etc. by semantic colour. Multi-hit
 * (off-hand swing) staggers via `seq`.
 */
import { useGame } from '../engine/state';
import { useSettings } from '../engine/settings';
import { projectToView, enemyVisualPos } from '../engine/projection';
import { viewportRect } from '../data/spell-vfx';
import { type Floater, floaterColor, FLOATER_SEQ_GAP } from '../combat/floaters';

function heroAnchor(partyIdx: number): { x: number; y: number } | null {
  const cards = document.querySelectorAll('.party-hud .member-card');
  const card = cards[partyIdx] as HTMLElement | undefined;
  const bar = card?.querySelector('.member-bars .bar.hp') as HTMLElement | undefined;
  if (!bar) return null;
  const r = bar.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top }; // rise from the bar's top edge
}

function enemyAnchor(enemyId: string): { x: number; y: number } | null {
  // Prefer the live HP strip so numbers rise from the red bar, not the head line.
  const bar = document.querySelector(
    `.combat-overlay-layer .enemy-hpbar[data-enemy-id="${CSS.escape(enemyId)}"] .enemy-bar`,
  ) as HTMLElement | null;
  if (bar) {
    const r = bar.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top };
  }
  // Fallback if the overlay hasn't painted yet this frame.
  const s = useGame.getState();
  const e = s.enemies.find((x) => x.id === enemyId);
  if (!e) return null;
  const vp = enemyVisualPos(e, performance.now());
  const proj = projectToView(vp.x, vp.y, s.visual.x, s.visual.y, s.visual.angle);
  if (!proj) return null;
  const v = viewportRect();
  const barTopPct = Math.max(3, 50 - proj.sizeFrac * 50 - 2);
  return { x: v.x + proj.fracX * v.w, y: v.y + (barTopPct / 100) * v.h };
}

function FloatingNumber({ f }: { f: Floater }) {
  const pos = f.target.kind === 'hero' ? heroAnchor(f.target.partyIdx) : enemyAnchor(f.target.enemyId);
  if (!pos) return null;
  return (
    <div
      className={`floater floater-${f.kind}${f.crit ? ' crit' : ''}`}
      style={{
        left: pos.x,
        top: pos.y,
        color: floaterColor(f),
        animationDelay: `${f.seq * FLOATER_SEQ_GAP}ms`,
      }}
    >
      {f.text}
    </div>
  );
}

export function FloatersOverlay() {
  const floaters = useGame((s) => s.floaters);
  const show = useSettings((s) => s.damageNumbers);
  if (!show || floaters.length === 0) return null;
  return (
    <>
      {floaters.map((f) => (
        <FloatingNumber key={f.id} f={f} />
      ))}
    </>
  );
}
