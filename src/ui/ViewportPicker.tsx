/**
 * A single transparent layer over the 3D viewport that turns mouse position
 * into an alpha-accurate sprite pick (see `pickSpriteAt` in the raycaster).
 * It's intentionally dumb: it reports the sprite under the cursor; the parent
 * decides eligibility (is this enemy targetable / this prop in reach) and what
 * to do. Replaces the old per-sprite rectangular `.enemy-hit` buttons, so hover
 * & click follow the figure's outline and overlapping sprites resolve to the
 * nearest one.
 *
 * Sits at the same z-index as the HP-bar layer (below the party HUD / action
 * panel / nav), so their clicks still win over the central view.
 */
import { useRef } from 'react';
import { pickSpriteAt, type PickKind, type PickResult } from '../engine/raycaster';

export function ViewportPicker({
  kinds,
  onHover,
  onActivate,
  disabled,
}: {
  /** Only picks of these kinds are reported (others → treated as empty), and
   *  drive the pointer cursor. */
  kinds: PickKind[];
  onHover: (pick: PickResult | null) => void;
  onActivate: (pick: PickResult | null) => void;
  disabled?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);

  const pickAt = (clientX: number, clientY: number): PickResult | null => {
    const el = ref.current;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return null;
    const p = pickSpriteAt((clientX - r.left) / r.width, (clientY - r.top) / r.height);
    return p && kinds.includes(p.kind) ? p : null;
  };

  const handleMove = (e: React.MouseEvent) => {
    if (disabled) return;
    const p = pickAt(e.clientX, e.clientY);
    if (ref.current) ref.current.style.cursor = p ? 'pointer' : 'default';
    onHover(p);
  };

  return (
    <div
      ref={ref}
      className="combat-overlay-layer"
      style={{ pointerEvents: disabled ? 'none' : 'auto' }}
      onMouseMove={handleMove}
      onMouseLeave={() => onHover(null)}
      onClick={(e) => { if (!disabled) onActivate(pickAt(e.clientX, e.clientY)); }}
    />
  );
}
