/**
 * Interaction modal for locked / trapped chests. The rogue can pick the lock
 * (DEX check) and disarm the trap (DEX check); failure has consequences. A
 * plain, safe chest never shows this — it opens on contact.
 */
import { useEffect, useState } from 'react';
import { useGame } from '../engine/state';
import { playSfx } from '../engine/audio';
import { PROPS } from '../data/props';
import { bestRogue, bestBruiser, successChance, LOCK_DC, TRAP_DC, FORCE_DC } from '../data/skills';
import { usePresence, OVERLAY_EXIT_MS } from './usePresence';

export function ChestPrompt() {
  const liveChestId = useGame((s) => s.chestPromptId);
  const { shown: chestPromptId, phase } = usePresence(liveChestId, OVERLAY_EXIT_MS);
  const props = useGame((s) => s.props);
  const party = useGame((s) => s.party);
  const close = useGame((s) => s.closeChestPrompt);
  const pickLock = useGame((s) => s.pickLock);
  const disarmTrap = useGame((s) => s.disarmTrap);
  const openChest = useGame((s) => s.openChest);
  const forceChest = useGame((s) => s.forceChest);

  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  // Reset the transient result whenever a different chest is opened.
  useEffect(() => {
    setResult(null);
  }, [chestPromptId]);

  useEffect(() => {
    if (!chestPromptId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [chestPromptId, close]);

  if (!chestPromptId || !party) return null;
  const prop = props.find((p) => p.id === chestPromptId);
  if (!prop || prop.type !== 'chest' || prop.opened) return null;

  const def = PROPS.chest;
  const rogue = bestRogue(party);
  const bruiser = bestBruiser(party);
  const broken = !!prop.lockBroken;
  const trapActive = !!prop.trapped && !prop.disarmed;
  const locked = !!prop.locked;
  const canOpen = !locked && !broken && !trapActive;
  // A sealed lid (locked or jammed) can always be smashed open by force.
  const sealed = locked || broken;

  const click = (fn: () => void) => () => { playSfx('ui_click'); fn(); };

  return (
    <div className={`overlay-root ${phase}`} onClick={click(close)}>
      <div className="door-prompt" onClick={(e) => e.stopPropagation()}>
        <div className="door-prompt-art">
          <img src={def.spritePath} alt="" />
        </div>
        <div className="door-prompt-body">
          <h2>Сундук</h2>
          <p className="door-prompt-text">
            {trapActive && '⚠ На крышке — скрытый механизм ловушки. '}
            {broken
              ? 'Замок заклинило намертво — отмычка больше не возьмёт.'
              : locked
                ? 'Заперт на замок.'
                : 'Замок вскрыт.'}
            {!trapActive && prop.trapped && ' Ловушка обезврежена.'}
          </p>

          {result && (
            <p className={`chest-result ${result.ok ? 'ok' : 'fail'}`}>
              {result.text}
            </p>
          )}

          <div className="door-prompt-buttons">
            {!broken && trapActive && (
              <button
                className="door-btn"
                disabled={!rogue}
                title={rogue ? `Шанс ${successChance(rogue.attributes.dex, TRAP_DC)}%` : 'Нужен плут'}
                onClick={click(() => setResult(disarmTrap(prop.id)))}
              >
                Обезвредить ловушку
                {rogue && <span className="chest-chance"> {successChance(rogue.attributes.dex, TRAP_DC)}%</span>}
              </button>
            )}
            {!broken && locked && (
              <button
                className="door-btn"
                disabled={!rogue}
                title={rogue ? `Один шанс: ${successChance(rogue.attributes.dex, LOCK_DC)}% — при провале замок сломается` : 'Нужен плут'}
                onClick={click(() => setResult(pickLock(prop.id)))}
              >
                Взломать замок
                {rogue && <span className="chest-chance"> {successChance(rogue.attributes.dex, LOCK_DC)}%</span>}
              </button>
            )}
            {canOpen && (
              <button
                className="door-btn primary"
                onClick={click(() => { openChest(prop.id); close(); })}
              >
                Открыть
              </button>
            )}
            {!canOpen && !sealed && trapActive && (
              <button
                className="door-btn risky"
                onClick={click(() => { openChest(prop.id); close(); })}
                title="Открыть, не обезвредив — ловушка сработает"
              >
                Открыть, не обезвредив (рискнуть)
              </button>
            )}
            {sealed && (
              <button
                className="door-btn risky"
                disabled={!bruiser}
                title={
                  bruiser
                    ? `Шанс ${successChance(bruiser.attributes.str, FORCE_DC)}%${trapActive ? ' — ловушка сработает' : ''}`
                    : 'Некому ломать'
                }
                onClick={click(() => {
                  const r = forceChest(prop.id);
                  setResult(r);
                  if (r.ok) close();
                })}
              >
                Выломать силой
                {bruiser && <span className="chest-chance"> {successChance(bruiser.attributes.str, FORCE_DC)}%</span>}
              </button>
            )}
            <button className="door-btn" onClick={click(close)}>
              Отойти
            </button>
          </div>

          {!rogue && (locked || trapActive) && (
            <div className="door-prompt-hint">Замки и ловушки — навык плута; выломать — сила</div>
          )}
        </div>
      </div>
    </div>
  );
}
