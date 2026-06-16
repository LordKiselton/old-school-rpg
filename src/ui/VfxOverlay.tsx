import { useGame } from '../engine/state';
import type { VfxVignette } from '../combat/vfx';

/** Renders combat vignette flashes. Floating numbers moved to the unified
 *  FloatersOverlay; screen shake & world-flash are handled by the renderer. */
export function VfxOverlay() {
  const vfx = useGame((s) => s.combat?.vfx ?? []);
  const vignettes = vfx.filter((v): v is VfxVignette => v.kind === 'vignette');
  return (
    <>
      {vignettes.map((v) => (
        <VignetteFlash key={v.id} vfx={v} />
      ))}
    </>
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
