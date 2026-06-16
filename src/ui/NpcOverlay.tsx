/**
 * Click-to-talk hit areas over reachable NPCs (mirrors ChestOverlay). Lets the
 * player re-approach a merchant / quest-giver by tapping rather than only by
 * bumping into them.
 */
import { useEffect } from 'react';
import { useGame } from '../engine/state';
import { projectToView } from '../engine/projection';
import { NPCS } from '../data/npcs';

export function NpcOverlay() {
  const scene = useGame((s) => s.scene);
  const npcs = useGame((s) => s.npcs);
  const visual = useGame((s) => s.visual);
  const logical = useGame((s) => s.logical);
  const dialogue = useGame((s) => s.dialogue);
  const hoveredNpcId = useGame((s) => s.hoveredNpcId);
  const setHoveredNpc = useGame((s) => s.setHoveredNpc);
  const interactNpc = useGame((s) => s.interactNpc);

  const reachable = npcs.filter(
    (n) =>
      !n.gone && !n.hostile &&
      Math.abs(n.x - logical.x) <= 1 &&
      Math.abs(n.y - logical.y) <= 1,
  );

  // Clear a stale highlight when the hovered NPC is no longer reachable /
  // on-screen (mouseLeave never fires when the hit-area unmounts).
  const reachableIds = reachable
    .filter((n) => projectToView(n.x, n.y, visual.x, visual.y, visual.angle))
    .map((n) => n.id);
  useEffect(() => {
    if (hoveredNpcId != null && !reachableIds.includes(hoveredNpcId)) setHoveredNpc(null);
  }, [hoveredNpcId, reachableIds.join(','), setHoveredNpc]);
  useEffect(() => () => setHoveredNpc(null), [setHoveredNpc]);

  if (scene !== 'dungeon') return null;
  if (reachable.length === 0) return null;

  return (
    <div className="combat-overlay-layer">
      {reachable.map((n) => {
        const proj = projectToView(n.x, n.y, visual.x, visual.y, visual.angle);
        if (!proj) return null;
        const leftPct = proj.fracX * 100;
        const hitWpct = proj.sizeFrac * 0.625 * 0.85 * 100;
        const hitHpct = proj.sizeFrac * 0.9 * 100;
        return (
          <div key={n.id} className="enemy-overlay clickable">
            <button
              className="enemy-hit"
              style={{ left: `${leftPct}%`, width: `${hitWpct}%`, height: `${hitHpct}%` }}
              onClick={() => interactNpc(n.id)}
              onMouseEnter={() => setHoveredNpc(n.id)}
              onMouseLeave={() => setHoveredNpc(null)}
              disabled={dialogue != null}
              aria-label={NPCS[n.type].name}
            />
          </div>
        );
      })}
    </div>
  );
}
