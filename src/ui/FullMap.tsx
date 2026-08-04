/** Full explored-map overlay (key M). Cropped to visited tiles; drag to pan
 *  (no scrollbars). Doors tip to destinations; tracked quest shows ◆. */
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type WheelEvent as ReactWheelEvent } from 'react';
import { useGame } from '../engine/state';
import { zoneDisplayName } from '../data/zones';
import { QUESTS } from '../data/quests';
import { MapView, type MapCellInfo } from './MiniMap';
import { exploredBounds } from './mapViewBounds';
import { OverlayTabs } from './OverlayTabs';

const DRAG_THRESHOLD = 5;

export function FullMap() {
  const map = useGame((s) => s.map);
  const visited = useGame((s) => s.visited);
  const setOverlay = useGame((s) => s.setOverlay);
  const mapId = useGame((s) => s.currentMapId);
  const px = useGame((s) => Math.floor(s.logical.x));
  const py = useGame((s) => Math.floor(s.logical.y));
  const trackedQuestId = useGame((s) => s.trackedQuestId);
  const quests = useGame((s) => s.quests);
  const scrollRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    pointerId: number;
    x: number;
    y: number;
    left: number;
    top: number;
    moved: boolean;
  } | null>(null);
  const didDragRef = useRef(false);
  const [dragging, setDragging] = useState(false);
  const [tip, setTip] = useState<string | null>(null);

  // Center on the party once when the overlay opens.
  useEffect(() => {
    const root = scrollRef.current;
    if (!root) return;
    const arrow = root.querySelector('.arrow');
    const id = requestAnimationFrame(() => {
      arrow?.scrollIntoView({ block: 'center', inline: 'center' });
    });
    return () => cancelAnimationFrame(id);
  }, []);

  if (!map) return null;

  const zone = zoneDisplayName(mapId, px, py);
  const bounds = exploredBounds(visited, map, px, py, 1);

  const trackedPin = (() => {
    if (!trackedQuestId) return null;
    const prog = quests[trackedQuestId];
    if (prog?.status !== 'active') return null;
    return QUESTS[trackedQuestId]?.stages[prog.stageIdx]?.mapPin ?? null;
  })();
  const questElsewhere =
    trackedPin && trackedPin.mapId !== mapId
      ? trackedPin
      : null;

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const el = scrollRef.current;
    if (!el) return;
    didDragRef.current = false;
    dragRef.current = {
      pointerId: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      left: el.scrollLeft,
      top: el.scrollTop,
      moved: false,
    };
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const el = scrollRef.current;
    if (!drag || !el || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
    if (!drag.moved) {
      drag.moved = true;
      didDragRef.current = true;
      el.setPointerCapture(e.pointerId);
      setDragging(true);
    }
    el.scrollLeft = drag.left - dx;
    el.scrollTop = drag.top - dy;
  };

  const endDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const wasDrag = drag.moved;
    dragRef.current = null;
    setDragging(false);
    if (wasDrag) {
      try {
        scrollRef.current?.releasePointerCapture(e.pointerId);
      } catch {
        /* already released */
      }
    }
  };

  const onWheel = (e: ReactWheelEvent<HTMLDivElement>) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollLeft += e.deltaX;
    el.scrollTop += e.deltaY;
  };

  const onCellActivate = (info: MapCellInfo) => {
    if (didDragRef.current) return;
    setTip(info.tip);
  };

  return (
    <div className="overlay-root" onClick={() => setOverlay(null)}>
      <div className="overlay-panel map-panel" onClick={(e) => e.stopPropagation()}>
        <OverlayTabs active="map" />
        <div className="map-meta" aria-live="polite">
          <span className="map-zone">{zone}</span>
          <span className="map-coords">{px}, {py}</span>
        </div>
        {questElsewhere && (
          <div className="map-quest-banner">
            Цель: {questElsewhere.label} — {zoneDisplayName(questElsewhere.mapId, questElsewhere.x, questElsewhere.y)}
          </div>
        )}
        <div
          ref={scrollRef}
          className={`map-scroll${dragging ? ' is-dragging' : ''}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onWheel={onWheel}
        >
          <MapView
            x0={bounds.x0}
            y0={bounds.y0}
            x1={bounds.x1}
            y1={bounds.y1}
            className="map-full"
            interactive
            onCellActivate={onCellActivate}
          />
        </div>
        {tip && (
          <div className="map-tip" role="status">
            {tip}
            <button type="button" className="map-tip-dismiss" onClick={() => setTip(null)} aria-label="Закрыть">
              ×
            </button>
          </div>
        )}
        <div className="map-legend">
          <span><span className="arrow">^</span> вы</span>
          <span><span className="enemy-mark">X</span> враг</span>
          <span><span className="chest-mark">■</span> сундук</span>
          <span><span className="campfire-mark">▲</span> костёр</span>
          <span><span className="door-mark">▎</span> дверь</span>
          <span><span className="quest-mark">◆</span> квест</span>
          <span className="map-pan-hint">зажмите и тяните · клик по двери</span>
        </div>
      </div>
    </div>
  );
}
