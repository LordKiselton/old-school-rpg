import { Compass } from './Compass';
import { MiniMap } from './MiniMap';
import { ZoneBanner } from './ZoneBanner';
import { QuestTracker } from './QuestTracker';

export function Hud() {
  return (
    <div className="hud">
      <QuestTracker />
      <div className="hud-map-col">
        <Compass />
        <MiniMap />
        <ZoneBanner />
      </div>
    </div>
  );
}
