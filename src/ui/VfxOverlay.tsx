import { useGame } from '../engine/state';
import type { VfxNumber, VfxVignette } from '../combat/vfx';

export function VfxOverlay() {
  const vfx = useGame((s) => s.combat?.vfx ?? []);
  const numbers = vfx.filter((v): v is VfxNumber => v.kind === 'number');
  const vignettes = vfx.filter((v): v is VfxVignette => v.kind === 'vignette');

  return (
    <>
      {numbers.map((n) => (
        <FloatingNumber key={n.id} vfx={n} />
      ))}
      {vignettes.map((v) => (
        <VignetteFlash key={v.id} vfx={v} />
      ))}
    </>
  );
}

function FloatingNumber({ vfx }: { vfx: VfxNumber }) {
  const pos = computePos(vfx.target);
  return (
    <div
      className={`vfx-num vfx-num-${vfx.tone}`}
      style={{ left: pos.x, top: pos.y }}
    >
      {vfx.text}
    </div>
  );
}

function VignetteFlash({ vfx }: { vfx: VfxVignette }) {
  return (
    <div
      className="vfx-vignette"
      style={{ '--vfx-mag': vfx.magnitude } as React.CSSProperties}
    />
  );
}

function computePos(target: VfxNumber['target']): { x: number; y: number } {
  if (target.kind === 'enemy') {
    return { x: window.innerWidth / 2, y: window.innerHeight * 0.3 };
  }
  // Anchor over the actual party card so it stays correct at any card size.
  const cards = document.querySelectorAll('.party-hud .member-card');
  const frame = (cards[target.partyIdx] as HTMLElement | undefined)?.querySelector(
    '.member-frame',
  ) as HTMLElement | undefined;
  if (frame) {
    const r = frame.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height * 0.42 };
  }
  return { x: window.innerWidth / 2, y: window.innerHeight - 200 };
}
