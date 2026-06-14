/**
 * Modal that fires when the party steps onto a door tile. Shows the door
 * art, name, and an interaction prompt: open or step back.
 *
 * Future: integrates lockpicking (rogue skill), keys (item check),
 * destination map id, traversal animation, etc.
 */
import { useEffect } from 'react';
import { useGame } from '../engine/state';
import { PROPS } from '../data/props';

export function DoorPrompt() {
  const doorPropId = useGame((s) => s.doorPropId);
  const props = useGame((s) => s.props);
  const closeDoorPrompt = useGame((s) => s.closeDoorPrompt);
  const openDoor = useGame((s) => s.openDoor);

  // Esc dismisses the prompt — same affordance as overlays
  useEffect(() => {
    if (!doorPropId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeDoorPrompt();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [doorPropId, closeDoorPrompt]);

  if (!doorPropId) return null;
  const prop = props.find((p) => p.id === doorPropId);
  if (!prop) return null;
  const def = PROPS[prop.type];

  return (
    <div className="overlay-root" onClick={closeDoorPrompt}>
      <div className="door-prompt" onClick={(e) => e.stopPropagation()}>
        <div className="door-prompt-art">
          <img src={def.spritePath} alt="" />
        </div>
        <div className="door-prompt-body">
          <h2>{def.name}</h2>
          <p className="door-prompt-text">
            Тяжёлая дубовая дверь, окованная железом. На замке.
          </p>
          <div className="door-prompt-buttons">
            <button
              className="door-btn primary"
              onClick={() => openDoor(doorPropId)}
            >
              Открыть
            </button>
            <button className="door-btn" onClick={closeDoorPrompt}>
              Отойти
            </button>
          </div>
          <div className="door-prompt-hint">
            ключи и взлом · Phase D.12
          </div>
        </div>
      </div>
    </div>
  );
}
