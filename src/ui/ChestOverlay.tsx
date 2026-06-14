/**
 * Click-to-interact overlay for chests in the dungeon. Each visible chest gets
 * an invisible hit area over its sprite: hovering highlights it (silhouette,
 * drawn by the raycaster), clicking opens it (or the lock/trap prompt).
 */
import { useGame } from '../engine/state';
import { projectToView } from '../engine/projection';

export function ChestOverlay() {
  const scene = useGame((s) => s.scene);
  const props = useGame((s) => s.props);
  const visual = useGame((s) => s.visual);
  const logical = useGame((s) => s.logical);
  const setHoveredProp = useGame((s) => s.setHoveredProp);
  const openChest = useGame((s) => s.openChest);
  const promptChest = useGame((s) => s.promptChest);
  const promptCampfire = useGame((s) => s.promptCampfire);
  const chestPromptId = useGame((s) => s.chestPromptId);
  const campfirePromptId = useGame((s) => s.campfirePromptId);

  if (scene !== 'dungeon') return null;
  // Chests and campfires within reach (Chebyshev radius 1) are interactive.
  const reachable = props.filter(
    (p) =>
      (p.type === 'campfire' || (p.type === 'chest' && !p.opened)) &&
      Math.abs(p.x - logical.x) <= 1 &&
      Math.abs(p.y - logical.y) <= 1,
  );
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
