import { useEffect, useRef, useState } from 'react';
import { useGame, type Overlay } from '../engine/state';
import { Inventory } from './Inventory';
import { CharacterSheet } from './CharacterSheet';
import { SpellsSheet } from './SpellsSheet';
import { Journal } from './Journal';
import { Settings } from './Settings';
import { FullMap } from './FullMap';

const COMPS: Record<Exclude<Overlay, null>, () => JSX.Element | null> = {
  inventory: Inventory,
  character: CharacterSheet,
  spells: SpellsSheet,
  quests: Journal,
  settings: Settings,
  map: FullMap,
};

/** How long the exit (pop-out + backdrop fade) animation runs before unmount.
 *  Must match the CSS `.overlay-host.out` animation durations. */
const EXIT_MS = 160;

/**
 * Mounts the active overlay and drives its enter/exit/switch animation, since
 * React would otherwise unmount instantly (no close animation). All overlays
 * share `.overlay-root` (backdrop) + `.overlay-panel`, so a wrapping host with
 * a phase class animates them via CSS:
 *   • in   — backdrop fades in, panel pops in (fresh open from nothing)
 *   • out  — backdrop fades out, panel pops out, THEN unmount (close)
 *   • swap — backdrop stays (no re-dim), new panel swaps in (tab switch)
 */
export function OverlayLayer() {
  const overlay = useGame((s) => s.overlay);
  const [shown, setShown] = useState<Overlay>(overlay);
  const [phase, setPhase] = useState<'in' | 'out' | 'swap'>('in');
  const timer = useRef(0);

  useEffect(() => {
    if (overlay === shown) return;
    window.clearTimeout(timer.current);
    if (overlay == null) {
      setPhase('out');
      timer.current = window.setTimeout(() => setShown(null), EXIT_MS);
    } else {
      setPhase(shown == null ? 'in' : 'swap');
      setShown(overlay);
    }
    return () => window.clearTimeout(timer.current);
  }, [overlay, shown]);

  if (!shown) return null;
  const Comp = COMPS[shown];
  if (!Comp) return null;
  return (
    <div className={`overlay-host ${phase}`}>
      <Comp />
    </div>
  );
}
