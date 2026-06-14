/** Full explored-map overlay (key M). Shows the whole grid, scrollable if it
 *  exceeds the viewport. Same fog-of-war / markers as the HUD minimap. */
import { useGame } from '../engine/state';
import { MapView } from './MiniMap';

export function FullMap() {
  const map = useGame((s) => s.map);
  const setOverlay = useGame((s) => s.setOverlay);
  if (!map) return null;

  return (
    <div className="overlay-root" onClick={() => setOverlay(null)}>
      <div className="overlay-panel map-panel" onClick={(e) => e.stopPropagation()}>
        <div className="overlay-header">
          <div className="overlay-section-title">Карта подземелья</div>
          <span className="overlay-hint">[M]/[Esc]</span>
        </div>
        <div className="map-scroll">
          <MapView x0={0} y0={0} x1={map.width - 1} y1={map.height - 1} className="map-full" />
        </div>
        <div className="map-legend">
          <span><span className="arrow">^</span> вы</span>
          <span><span className="enemy-mark">X</span> враг</span>
          <span><span className="chest-mark">■</span> сундук</span>
          <span><span className="campfire-mark">▲</span> костёр</span>
        </div>
      </div>
    </div>
  );
}
