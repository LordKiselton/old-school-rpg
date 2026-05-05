import { useGame } from '../engine/state';
import type { VfxNumber, VfxVignette } from '../combat/vfx';

const PARTY_CARD_W = 96;
const PARTY_GAP = 6;
const PARTY_BOTTOM_OFFSET = 151;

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
  const total = 4 * PARTY_CARD_W + 3 * PARTY_GAP;
  const startX = window.innerWidth / 2 - total / 2;
  const cx = startX + target.partyIdx * (PARTY_CARD_W + PARTY_GAP) + PARTY_CARD_W / 2;
  const cy = window.innerHeight - PARTY_BOTTOM_OFFSET;
  return { x: cx, y: cy };
}
