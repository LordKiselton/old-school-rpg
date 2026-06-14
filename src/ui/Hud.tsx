import { Compass } from './Compass';
import { MiniMap } from './MiniMap';

export function Hud() {
  return (
    <div className="hud">
      <Compass />
      <MiniMap />
    </div>
  );
}
