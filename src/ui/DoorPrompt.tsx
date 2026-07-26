/**
 * Modal that fires when the party steps onto a door tile. Branches on the
 * door's nature:
 *   - plain door  → just open;
 *   - locked door → silver key / lockpick (rogue, jams on fail) / force (STR);
 *   - quest door  → opens ONLY with its unique key, no other way in.
 */
import { useEffect, useState } from 'react';
import { useGame } from '../engine/state';
import { playSfx } from '../engine/audio';
import { PROPS } from '../data/props';
import { ITEMS } from '../data/items';
import { bestRogue, bestBruiser, successChance, DOOR_LOCK_DC, FORCE_DC } from '../data/skills';
import { usePresence, OVERLAY_EXIT_MS } from './usePresence';

export function DoorPrompt() {
  const liveDoorId = useGame((s) => s.doorPropId);
  const { shown: doorPropId, phase } = usePresence(liveDoorId, OVERLAY_EXIT_MS);
  const props = useGame((s) => s.props);
  const party = useGame((s) => s.party);
  const inventory = useGame((s) => s.inventory);
  const closeDoorPrompt = useGame((s) => s.closeDoorPrompt);
  const openDoor = useGame((s) => s.openDoor);
  const unlockDoor = useGame((s) => s.unlockDoor);
  const pickDoorLock = useGame((s) => s.pickDoorLock);
  const bashDoor = useGame((s) => s.bashDoor);

  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => setResult(null), [doorPropId]);

  useEffect(() => {
    if (!doorPropId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeDoorPrompt();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [doorPropId, closeDoorPrompt]);

  if (!doorPropId || !party) return null;
  const prop = props.find((p) => p.id === doorPropId);
  if (!prop || prop.type !== 'door') return null;

  const def = PROPS.door;
  const rogue = bestRogue(party);
  const bruiser = bestBruiser(party);
  const jammed = !!prop.doorJammed;
  const locked = !!prop.doorLocked;
  const isQuest = !!prop.questDoor;

  const silverKeys = inventory.find((s) => s.itemId === 'silver-key')?.count ?? 0;
  const questKeyId = prop.keyId;
  const hasQuestKey = !!questKeyId && (inventory.find((s) => s.itemId === questKeyId)?.count ?? 0) > 0;
  const questKeyName = questKeyId ? ITEMS[questKeyId]?.name ?? 'особый ключ' : 'особый ключ';

  // The quest-door art is the monster door; everything else the wooden door.
  const artSrc = isQuest ? '/sprites/props/door-monster-closed.png' : def.spritePath;
  const title = isQuest ? 'Дверь-чудовище' : locked ? 'Запертая дверь' : def.name;
  const blurb = isQuest
    ? 'Створка скалится костяной пастью. Обычной отмычке здесь не место — она ждёт свой ключ.'
    : locked
      ? jammed
        ? 'Тяжёлая дверь, окованная железом. Замок заклинило — теперь только силой.'
        : 'Тяжёлая дверь, окованная железом. Заперта на замок.'
      : 'Тяжёлая дубовая дверь. Не заперта.';

  const click = (fn: () => void) => () => { playSfx('ui_click'); fn(); };

  return (
    <div className={`overlay-root ${phase}`} onClick={() => { playSfx('ui_click'); closeDoorPrompt(); }}>
      <div className="door-prompt" onClick={(e) => e.stopPropagation()}>
        <div className="door-prompt-art">
          <img src={artSrc} alt="" />
        </div>
        <div className="door-prompt-body">
          <h2>{title}</h2>
          <p className="door-prompt-text">{blurb}</p>

          {result && (
            <p className={`chest-result ${result.ok ? 'ok' : 'fail'}`}>{result.text}</p>
          )}

          <div className="door-prompt-buttons">
            {/* Plain unlocked door */}
            {!isQuest && !locked && (
              <button className="door-btn primary" onClick={click(() => openDoor(doorPropId))}>
                Открыть
              </button>
            )}

            {/* Quest door — unique key only */}
            {isQuest && (
              <button
                className="door-btn primary"
                disabled={!hasQuestKey}
                title={hasQuestKey ? '' : `Нужен предмет: ${questKeyName}`}
                onClick={click(() => setResult(unlockDoor(doorPropId)))}
              >
                {hasQuestKey ? `Открыть · ${questKeyName}` : `Нужен: ${questKeyName}`}
              </button>
            )}

            {/* Locked normal door — key / pick / bash */}
            {!isQuest && locked && (
              <>
                <button
                  className="door-btn primary"
                  disabled={silverKeys < 1}
                  title={silverKeys < 1 ? 'Нет серебряного ключа' : ''}
                  onClick={click(() => setResult(unlockDoor(doorPropId)))}
                >
                  Серебряный ключ{silverKeys > 0 ? ` (${silverKeys})` : ''}
                </button>
                {!jammed && (
                  <button
                    className="door-btn"
                    disabled={!rogue}
                    title={rogue ? `Шанс ${successChance(rogue.attributes.dex, DOOR_LOCK_DC)}% — при провале замок заклинит` : 'Нужен плут'}
                    onClick={click(() => setResult(pickDoorLock(doorPropId)))}
                  >
                    Взломать
                    {rogue && <span className="chest-chance"> {successChance(rogue.attributes.dex, DOOR_LOCK_DC)}%</span>}
                  </button>
                )}
                <button
                  className="door-btn risky"
                  disabled={!bruiser}
                  title={bruiser ? `Шанс ${successChance(bruiser.attributes.str, FORCE_DC)}%` : 'Некому ломать'}
                  onClick={click(() => setResult(bashDoor(doorPropId)))}
                >
                  Выломать
                  {bruiser && <span className="chest-chance"> {successChance(bruiser.attributes.str, FORCE_DC)}%</span>}
                </button>
              </>
            )}

            <button className="door-btn" onClick={click(closeDoorPrompt)}>
              Отойти
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
