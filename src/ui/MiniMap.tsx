import { useGame } from '../engine/state';
import { doorTargetFor, type MapId } from '../world/maps';
import { mapDisplayName } from '../data/zones';
import { QUESTS, type QuestMapPin } from '../data/quests';

const ARROWS = ['^', '>', 'v', '<'];

/** How many tiles around the party the HUD minimap shows (window radius).
 *  Compact — keeps the top-right block small. */
const MINI_RADIUS = 4;

export type MapCellKind = 'door' | 'quest' | 'quest-door';

export interface MapCellInfo {
  kind: MapCellKind;
  x: number;
  y: number;
  /** Tip text (door destination or quest label). */
  tip: string;
}

/**
 * Renders a rectangular window of the map [x0..x1, y0..y1] (inclusive) with
 * fog-of-war, enemies (only seen), props and the party arrow. Used both by
 * the small HUD minimap (a window around the party) and the full-map overlay.
 */
export function MapView({
  x0, y0, x1, y1, className,
  interactive = false,
  onCellActivate,
}: {
  x0: number; y0: number; x1: number; y1: number; className: string;
  /** Full-map: clickable doors / quest pins with tips. */
  interactive?: boolean;
  onCellActivate?: (info: MapCellInfo) => void;
}) {
  const map = useGame((s) => s.map);
  const mapId = useGame((s) => s.currentMapId);
  const px = useGame((s) => s.logical.x);
  const py = useGame((s) => s.logical.y);
  const facing = useGame((s) => s.logical.facing);
  const visited = useGame((s) => s.visited);
  const enemies = useGame((s) => s.enemies);
  const props = useGame((s) => s.props);
  const combat = useGame((s) => s.combat);
  const trackedQuestId = useGame((s) => s.trackedQuestId);
  const quests = useGame((s) => s.quests);
  if (!map) return null;

  const arrow = ARROWS[facing];
  const engagedIds = combat ? new Set(combat.enemyIds) : null;
  const slottedIds = combat
    ? new Set(combat.frontSlots.map((s) => s.enemyId).filter(Boolean) as string[])
    : null;
  const enemyAt = new Map<number, boolean>();
  for (const e of enemies) {
    if (e.hp <= 0) continue;
    if (engagedIds && engagedIds.has(e.id) && slottedIds && !slottedIds.has(e.id)) continue;
    const i = e.y * map.width + e.x;
    const inCurrentFight = !!engagedIds && engagedIds.has(e.id);
    if (!visited.has(i) && !inCurrentFight) continue;
    enemyAt.set(i, true);
  }
  const propAt = new Map<number, { type: string; opened?: boolean }>();
  for (const p of props) {
    propAt.set(p.y * map.width + p.x, { type: p.type, opened: p.opened });
  }

  const questAt = new Map<number, MapCellInfo>();
  if (interactive && trackedQuestId) {
    const prog = quests[trackedQuestId];
    const pin = prog?.status === 'active'
      ? QUESTS[trackedQuestId]?.stages[prog.stageIdx]?.mapPin
      : undefined;
    for (const m of resolveQuestMarkers(mapId, pin, props)) {
      questAt.set(m.y * map.width + m.x, m);
    }
  }

  const doorTip = (x: number, y: number): string | null => {
    const t = doorTargetFor(mapId, x, y);
    if (!t) return null;
    return `→ ${mapDisplayName(t.mapId)}`;
  };

  const rows = [];
  for (let y = y0; y <= y1; y++) {
    const cells = [];
    for (let x = x0; x <= x1; x++) {
      if (x < 0 || y < 0 || x >= map.width || y >= map.height) {
        cells.push(<span key={x}> </span>);
        continue;
      }
      if (x === px && y === py) {
        cells.push(<span key={x} className="arrow">{arrow}</span>);
        continue;
      }
      const i = y * map.width + x;
      const questInfo = questAt.get(i);
      // Tracked quest pin: visible even through fog on the current map.
      if (questInfo && (questInfo.kind === 'quest' || visited.has(i))) {
        cells.push(
          <span
            key={x}
            className="quest-mark"
            title={questInfo.tip}
            data-map-cell="quest"
            onClick={interactive ? (e) => { e.stopPropagation(); onCellActivate?.(questInfo); } : undefined}
          >
            ◆
          </span>,
        );
        continue;
      }
      const isSlotEnemy = enemyAt.has(i);
      if (!visited.has(i) && !isSlotEnemy) {
        cells.push(<span key={x}> </span>);
        continue;
      }
      if (isSlotEnemy) {
        cells.push(<span key={x} className="enemy-mark">X</span>);
        continue;
      }
      const propInfo = propAt.get(i);
      if (propInfo?.type === 'campfire') {
        cells.push(<span key={x} className="campfire-mark">▲</span>);
        continue;
      }
      if (propInfo?.type === 'chest') {
        cells.push(<span key={x} className={`chest-mark${propInfo.opened ? ' opened' : ''}`}>{propInfo.opened ? '□' : '■'}</span>);
        continue;
      }
      if (propInfo?.type === 'door') {
        const tip = doorTip(x, y);
        const info: MapCellInfo | null = tip
          ? { kind: 'door', x, y, tip }
          : null;
        cells.push(
          <span
            key={x}
            className={`door-mark${interactive && tip ? ' is-linked' : ''}`}
            title={tip ?? undefined}
            data-map-cell="door"
            onClick={interactive && info ? (e) => { e.stopPropagation(); onCellActivate?.(info); } : undefined}
          >
            ▎
          </span>,
        );
        continue;
      }
      const tile = map.tiles[i];
      // Tile-door glyph (no prop) — still try door link for tip.
      if (tile === 'door') {
        const tip = doorTip(x, y);
        const info: MapCellInfo | null = tip
          ? { kind: 'door', x, y, tip }
          : null;
        cells.push(
          <span
            key={x}
            className={`door-mark${interactive && tip ? ' is-linked' : ''}`}
            title={tip ?? undefined}
            onClick={interactive && info ? (e) => { e.stopPropagation(); onCellActivate?.(info); } : undefined}
          >
            +
          </span>,
        );
        continue;
      }
      cells.push(<span key={x}>{tile === 'wall' ? '█' : '·'}</span>);
    }
    rows.push(<div key={y} className="row">{cells}</div>);
  }

  return <div className={className}>{rows}</div>;
}

function resolveQuestMarkers(
  mapId: MapId,
  pin: QuestMapPin | undefined,
  props: { type: string; x: number; y: number }[],
): MapCellInfo[] {
  if (!pin) return [];
  if (pin.mapId === mapId) {
    return [{ kind: 'quest', x: pin.x, y: pin.y, tip: pin.label }];
  }
  // Objective is elsewhere — mark doors on this map that lead there.
  const out: MapCellInfo[] = [];
  for (const p of props) {
    if (p.type !== 'door') continue;
    const t = doorTargetFor(mapId, p.x, p.y);
    if (t?.mapId === pin.mapId) {
      out.push({
        kind: 'quest-door',
        x: p.x,
        y: p.y,
        tip: `→ ${pin.label} (${mapDisplayName(pin.mapId)})`,
      });
    }
  }
  return out;
}

export function MiniMap() {
  const px = useGame((s) => s.logical.x);
  const py = useGame((s) => s.logical.y);
  const map = useGame((s) => s.map);
  if (!map) return null;
  // Fixed window around the party — size never changes with the map.
  return (
    <MapView
      x0={px - MINI_RADIUS}
      y0={py - MINI_RADIUS}
      x1={px + MINI_RADIUS}
      y1={py + MINI_RADIUS}
      className="minimap"
    />
  );
}
