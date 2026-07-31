import { useGame } from '../engine/state';
import { zoneDisplayName } from '../data/zones';

/** Current dungeon zone — below minimap in HUD, same chrome as Compass. */
export function ZoneBanner() {
  const scene = useGame((s) => s.scene);
  const mapId = useGame((s) => s.currentMapId);
  const tx = useGame((s) => Math.floor(s.logical.x));
  const ty = useGame((s) => Math.floor(s.logical.y));

  if (scene !== 'dungeon' && scene !== 'combat') return null;

  const name = zoneDisplayName(mapId, tx, ty);

  return (
    <div className="compass" aria-live="polite">
      {name}
    </div>
  );
}
