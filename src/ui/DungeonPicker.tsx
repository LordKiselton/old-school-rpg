/**
 * Dungeon hover/click for props (chests, campfires, levers) and NPCs, via the
 * alpha-accurate sprite picker. Replaces the old rectangular hit areas of
 * ChestOverlay + NpcOverlay: one layer, silhouette-following hover, overlapping
 * sprites resolve to the nearest. Eligibility: props within Chebyshev reach 1,
 * NPCs on an orthogonal neighbor tile only. The highlight silhouette itself is
 * drawn by the raycaster.
 */
import { useEffect } from 'react';
import { useGame } from '../engine/state';
import { isCardinallyAdjacent } from '../world/adjacency';
import { ViewportPicker } from './ViewportPicker';
import type { PickResult } from '../engine/raycaster';

export function DungeonPicker() {
  const scene = useGame((s) => s.scene);
  const props = useGame((s) => s.props);
  const npcs = useGame((s) => s.npcs);
  const logical = useGame((s) => s.logical);
  const dialogue = useGame((s) => s.dialogue);
  const chestPromptId = useGame((s) => s.chestPromptId);
  const campfirePromptId = useGame((s) => s.campfirePromptId);
  const setHoveredProp = useGame((s) => s.setHoveredProp);
  const setHoveredNpc = useGame((s) => s.setHoveredNpc);
  const openChest = useGame((s) => s.openChest);
  const promptChest = useGame((s) => s.promptChest);
  const promptCampfire = useGame((s) => s.promptCampfire);
  const toggleLeverAt = useGame((s) => s.toggleLeverAt);
  const interactNpc = useGame((s) => s.interactNpc);

  const inReach = (x: number, y: number) =>
    Math.abs(x - logical.x) <= 1 && Math.abs(y - logical.y) <= 1;

  const reachProps = new Map(
    props
      .filter(
        (p) =>
          (p.type === 'campfire' ||
            (p.type === 'chest' && !p.opened)) &&
          inReach(p.x, p.y),
      )
      .map((p) => [p.id, p]),
  );
  const reachNpcs = new Map(
    npcs
      .filter((n) => !n.gone && !n.hostile && isCardinallyAdjacent(logical.x, logical.y, n.x, n.y))
      .map((n) => [n.id, n]),
  );

  const promptOpen = chestPromptId != null || campfirePromptId != null || dialogue != null;
  const disabled = scene !== 'dungeon' || promptOpen;

  // Clear any lingering highlight when the picker can't act (prompt opens,
  // scene change, unmount) — the layer goes inert and won't fire onHover(null).
  useEffect(() => {
    if (disabled) { setHoveredProp(null); setHoveredNpc(null); }
  }, [disabled, setHoveredProp, setHoveredNpc]);
  useEffect(() => () => { setHoveredProp(null); setHoveredNpc(null); }, [setHoveredProp, setHoveredNpc]);

  if (scene !== 'dungeon') return null;

  const hover = (p: PickResult | null) => {
    if (p?.kind === 'prop' && reachProps.has(p.id)) {
      setHoveredProp(p.id); setHoveredNpc(null);
    } else if (p?.kind === 'npc' && reachNpcs.has(p.id)) {
      setHoveredNpc(p.id); setHoveredProp(null);
    } else {
      setHoveredProp(null); setHoveredNpc(null);
    }
  };

  const activate = (pick: PickResult | null) => {
    if (pick?.kind === 'prop') {
      const p = reachProps.get(pick.id);
      if (!p) return;
      if (p.type === 'campfire') promptCampfire(p.id);
      else if (p.locked || (p.trapped && !p.disarmed) || p.lockBroken) promptChest(p.id);
      else openChest(p.id);
    } else if (pick?.kind === 'npc' && reachNpcs.has(pick.id)) {
      interactNpc(pick.id);
    } else {
      // Wall levers have no billboard — click while facing an adjacent lever.
      const f = logical.facing;
      const fx = f === 1 ? 1 : f === 3 ? -1 : 0;
      const fy = f === 2 ? 1 : f === 0 ? -1 : 0;
      const lx = logical.x + fx;
      const ly = logical.y + fy;
      if (props.some((p) => p.type === 'lever' && p.x === lx && p.y === ly)) {
        toggleLeverAt(lx, ly);
      }
    }
  };

  return (
    <ViewportPicker kinds={['prop', 'npc']} disabled={disabled} onHover={hover} onActivate={activate} />
  );
}
