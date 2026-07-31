import { Compass } from './Compass';
import { MiniMap } from './MiniMap';
import { ZoneBanner } from './ZoneBanner';

export function Hud() {
  return (
    <div className="hud">
      <Compass />
      <MiniMap />
      <ZoneBanner />
    </div>
  );
}
