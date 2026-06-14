/**
 * Click-to-interact overlay for chests in the dungeon. Each visible chest gets
 * an invisible hit area over its sprite: hovering highlights it (silhouette,
 * drawn by the raycaster), clicking opens it (or the lock/trap prompt).
 */
import { useEffect } from 'react';
import { useGame } from '../engine/state';
import { projectToView } from '../engine/projection';

export function ChestOverlay() {
  const scene = useGame((s) => s.scene);
  const props = useGame((s) => s.props);
  const visual = useGame((s) => s.visual);
  const logical = useGame((s) => s.logical);
  const setHoveredProp = useGame((s) => s.setHoveredProp);
  const hoveredPropId = useGame((s) => s.hoveredPropId);
  const openChest = useGame((s) => s.openChest);
  const promptChest = useGame((s) => s.promptChest);
  const promptCampfire = useGame((s) => s.promptCampfire);
  const chestPromptId = useGame((s) => s.chestPromptId);
  const campfirePromptId = useGame((s) => s.campfirePromptId);

  // Chests and campfires within reach (Chebyshev radius 1) are interactive.
  const reachable = props.filter(
    (p) =>
      (p.type === 'campfire' || (p.type === 'chest' && !p.opened)) &&
      Math.abs(p.x - logical.x) <= 1 &&
      Math.abs(p.y - logical.y) <= 1,
  );

  // The hit-areas unmount when the player walks off / turns away, and
  // `onMouseLeave` never fires on unmount — so a highlighted prop would
  // stay highlighted. Clear the hover whenever the hovered prop is no
  // longer one of the reachable, on-screen interactive props.
  const projectedIds = reachable
    .filter((p) => projectToView(p.x, p.y, visual.x, visual.y, visual.angle))
    .map((p) => p.id);
  useEffect(() => {
    if (hoveredPropId != null && !projectedIds.includes(hoveredPropId)) {
      setHoveredProp(null);
    }
  }, [hoveredPropId, projectedIds.join(','), setHoveredProp]);
  // Drop any lingering highlight when this overlay goes away entirely
  // (scene change, combat start).
  useEffect(() => () => setHoveredProp(null), [setHoveredProp]);

  if (scene !== 'dungeon') return null;
  if (reachable.length === 0) return null;

  const interact = (p: (typeof reachable)[number]) => {
    if (p.type === 'campfire') {
      promptCampfire(p.id);
    } else if (p.locked || (p.trapped && !p.disarmed) || p.lockBroken) {
      promptChest(p.id);
    } else {
      openChest(p.id);
    }
  };

  const promptOpen = chestPromptId != null || campfirePromptId != null;

  return (
    <div className="combat-overlay-layer">
      {reachable.map((p) => {
        const proj = projectToView(p.x, p.y, visual.x, visual.y, visual.angle);
        if (!proj) return null;
        const leftPct = proj.fracX * 100;
        const hitWpct = proj.sizeFrac * 0.625 * 0.85 * 100;
        const hitHpct = proj.sizeFrac * 0.9 * 100;
        return (
          <div key={p.id} className="enemy-overlay clickable">
            <button
              className="enemy-hit"
              style={{ left: `${leftPct}%`, width: `${hitWpct}%`, height: `${hitHpct}%` }}
              onClick={() => interact(p)}
              onMouseEnter={() => setHoveredProp(p.id)}
              onMouseLeave={() => setHoveredProp(null)}
              // Don't keep a stale hover highlight while a prompt is open.
              disabled={promptOpen}
              aria-label={p.type === 'campfire' ? 'Костёр' : 'Сундук'}
            />
          </div>
        );
      })}
    </div>
  );
}
