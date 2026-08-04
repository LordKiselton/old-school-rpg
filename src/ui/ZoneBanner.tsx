import { useGame } from '../engine/state';
import { zoneDisplayName } from '../data/zones';

/** Current dungeon zone + party tile — below minimap in HUD, same chrome as Compass. */
export function ZoneBanner() {
  const scene = useGame((s) => s.scene);
  const mapId = useGame((s) => s.currentMapId);
  const tx = useGame((s) => Math.floor(s.logical.x));
  const ty = useGame((s) => Math.floor(s.logical.y));

  if (scene !== 'dungeon' && scene !== 'combat') return null;

  const name = zoneDisplayName(mapId, tx, ty);

  return (
    <div className="compass zone-banner" aria-live="polite">
      <div className="zone-name">{name}</div>
      <div className="zone-coords">{tx}, {ty}</div>
    </div>
  );
}
