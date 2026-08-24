/**
 * Door interaction modal. After a successful skill check the door unlocks and
 * the final action is «Открыть» (no auto-traverse).
 *
 * Actions that cannot apply to this door type/state are omitted (quest key on a
 * normal door, pick/bash on an unlocked door). “Unavailable right now” (no key
 * in inventory, no rogue) stays mounted and disabled so the stack does not jump
 * within a given state.
 */
import { useEffect, useRef, useState } from 'react';
import { assetUrl } from '../engine/asset-url';
import { useGame } from '../engine/state';
import { playSfx } from '../engine/audio';
import { PROPS } from '../data/props';
import { ITEMS } from '../data/items';
import {
  bestRogue,
  bestBruiser,
  successChance,
  DOOR_LOCK_DC,
  FORCE_DC,
  type SkillCheckResult,
} from '../data/skills';
import { usePresence, OVERLAY_EXIT_MS } from './usePresence';
import { CheckStrip, type CheckStripPlay } from './CheckStrip';
import { PromptActionSlot } from './PromptActionSlot';

type View = {
  jammed: boolean;
  locked: boolean;
  isQuest: boolean;
};

function toPlay(r: SkillCheckResult): CheckStripPlay | null {
  if (!r.check) return null;
  return {
    d20: r.check.d20,
    stat: r.check.stat,
    total: r.check.total,
    ok: r.ok,
    crit: r.check.crit,
    fumble: r.check.fumble,
    outcome: r.outcome,
  };
}

function doorTitle(v: View, plainName: string): string {
  if (v.isQuest) return 'Дверь-чудовище';
  if (v.locked) return 'Запертая дверь';
  return plainName;
}

function doorBlurb(v: View): string {
  if (v.isQuest) {
    return 'Створка скалится костяной пастью. Обычной отмычке здесь не место — она ждёт свой ключ.';
  }
  if (v.locked) {
    return v.jammed
      ? 'Тяжёлая дверь, окованная железом. Замок заклинило — теперь только силой.'
      : 'Тяжёлая дверь, окованная железом. Заперта на замок.';
  }
  return 'Тяжёлая дубовая дверь. Не заперта.';
}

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
  const resolveSkillCheck = useGame((s) => s.resolveSkillCheck);

  const [play, setPlay] = useState<CheckStripPlay | null>(null);
  const [busy, setBusy] = useState(false);
  const [frozen, setFrozen] = useState<View | null>(null);
  const [stripDc, setStripDc] = useState(DOOR_LOCK_DC);
  const [stripLabel, setStripLabel] = useState('Ловкость');
  const [keyNote, setKeyNote] = useState<string | null>(null);
  const pendingRef = useRef<SkillCheckResult | null>(null);

  useEffect(() => {
    setPlay(null);
    setBusy(false);
    setFrozen(null);
    setKeyNote(null);
    pendingRef.current = null;
  }, [doorPropId]);

  useEffect(() => {
    if (!doorPropId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) closeDoorPrompt();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [doorPropId, closeDoorPrompt, busy]);

  if (!doorPropId || !party) return null;
  const prop = props.find((p) => p.id === doorPropId);
  if (!prop || prop.type !== 'door') return null;

  const def = PROPS.door;
  const rogue = bestRogue(party);
  const bruiser = bestBruiser(party);

  const live: View = {
    jammed: !!prop.doorJammed,
    locked: !!prop.doorLocked,
    isQuest: !!prop.questDoor,
  };
  const v = frozen ?? live;

  const silverKeys = inventory.find((s) => s.itemId === 'silver-key')?.count ?? 0;
  const questKeyId = prop.keyId;
  const hasQuestKey = !!questKeyId && (inventory.find((s) => s.itemId === questKeyId)?.count ?? 0) > 0;
  const questKeyName = questKeyId ? ITEMS[questKeyId]?.name ?? 'особый ключ' : 'особый ключ';

  const canOpen = !v.isQuest && !v.locked;
  const canPick = !v.isQuest && v.locked && !v.jammed;
  const canBash = !v.isQuest && v.locked;
  /** Show lock tools only while this door still needs unlocking. */
  const showLockTools = !v.isQuest && v.locked;
  const showQuestKey = v.isQuest;

  const artSrc = v.isQuest ? '/sprites/props/door-monster-closed.png' : def.spritePath;
  const showCheck = !v.isQuest && (v.locked || v.jammed);
  const idleDc = v.jammed ? FORCE_DC : DOOR_LOCK_DC;
  const idleLabel = v.jammed ? 'Сила' : 'Ловкость';

  const click = (fn: () => void) => () => {
    if (busy) return;
    playSfx('ui_click');
    fn();
  };

  const runCheck = (r: SkillCheckResult) => {
    const next = toPlay(r);
    if (!next || !r.check) {
      if (!r.check && r.outcome) setKeyNote(r.outcome);
      return;
    }
    setFrozen(live);
    setKeyNote(null);
    pendingRef.current = r;
    setStripDc(r.check.dc);
    setStripLabel(r.check.statLabel === 'ЛОВ' ? 'Ловкость' : 'Сила');
    setBusy(true);
    setPlay(next);
  };

  const onStripDone = () => {
    if (pendingRef.current) resolveSkillCheck(pendingRef.current);
    pendingRef.current = null;
    setFrozen(null);
    setBusy(false);
  };

  return (
    <div className={`overlay-root ${phase}`} onClick={() => { if (!busy) { playSfx('ui_click'); closeDoorPrompt(); } }}>
      <div className="door-prompt interact-prompt" onClick={(e) => e.stopPropagation()}>
        <div className="door-prompt-art">
          <img src={assetUrl(artSrc)} alt="" />
        </div>
        <div className="door-prompt-body">
          <h2>{doorTitle(v, def.name)}</h2>
          <p className="door-prompt-text">{doorBlurb(v)}</p>

          <div className={`check-strip-slot${showCheck ? '' : ' is-hidden'}`}>
            {showCheck && (
              <CheckStrip
                dc={play ? stripDc : idleDc}
                statLabel={play ? stripLabel : idleLabel}
                play={play}
                onDone={onStripDone}
              />
            )}
          </div>

          <div className="door-prompt-note">
            {keyNote ? (
              <p className={`chest-result ${keyNote.includes('Нужен') || keyNote.includes('Нет') ? 'fail' : 'ok'}`}>
                {keyNote}
              </p>
            ) : (
              <p className="chest-result">&nbsp;</p>
            )}
          </div>

          <div className="door-prompt-buttons">
            <PromptActionSlot when={!v.isQuest}>
              <button
                className="door-btn primary"
                disabled={!canOpen || busy}
                title={canOpen ? '' : 'Сначала отоприте дверь'}
                onClick={click(() => openDoor(doorPropId))}
              >
                <span className="door-btn-main">Открыть</span>
              </button>
            </PromptActionSlot>

            <PromptActionSlot when={showQuestKey}>
              <button
                className="door-btn primary"
                disabled={!hasQuestKey || busy}
                title={hasQuestKey ? '' : `Нужен предмет: ${questKeyName}`}
                onClick={click(() => {
                  const r = unlockDoor(doorPropId);
                  setKeyNote(r.text);
                })}
              >
                <span className="door-btn-main">
                  {hasQuestKey ? `Открыть · ${questKeyName}` : `Нужен: ${questKeyName}`}
                </span>
              </button>
            </PromptActionSlot>

            <PromptActionSlot when={showLockTools}>
              <button
                className="door-btn primary"
                disabled={silverKeys < 1 || busy}
                title={silverKeys < 1 ? 'Нет серебряного ключа' : ''}
                onClick={click(() => {
                  const r = unlockDoor(doorPropId);
                  setKeyNote(r.text);
                })}
              >
                <span className="door-btn-main">
                  Серебряный ключ{silverKeys > 0 ? ` (${silverKeys})` : ''}
                </span>
              </button>
            </PromptActionSlot>

            <PromptActionSlot when={showLockTools}>
              <button
                className="door-btn"
                disabled={!canPick || !rogue || busy}
                title={
                  !canPick
                    ? (v.jammed ? 'Замок заклинило' : 'Дверь уже открыта')
                    : !rogue
                      ? 'Нужен плут'
                      : `Шанс ${successChance(rogue.attributes.dex, DOOR_LOCK_DC)}%`
                }
                onClick={click(() => runCheck(pickDoorLock(doorPropId)))}
              >
                <span className="door-btn-main">
                  Взломать
                  {canPick && rogue && (
                    <span className="chest-chance"> {successChance(rogue.attributes.dex, DOOR_LOCK_DC)}%</span>
                  )}
                </span>
                {canPick && rogue && <span className="door-btn-hero">{rogue.name}</span>}
              </button>
            </PromptActionSlot>

            <PromptActionSlot when={showLockTools}>
              <button
                className="door-btn risky"
                disabled={!canBash || !bruiser || busy}
                title={
                  !canBash
                    ? 'Дверь уже открыта'
                    : !bruiser
                      ? 'Некому ломать'
                      : `Шанс ${successChance(bruiser.attributes.str, FORCE_DC)}%`
                }
                onClick={click(() => runCheck(bashDoor(doorPropId)))}
              >
                <span className="door-btn-main">
                  Выломать
                  {canBash && bruiser && (
                    <span className="chest-chance"> {successChance(bruiser.attributes.str, FORCE_DC)}%</span>
                  )}
                </span>
                {canBash && bruiser && <span className="door-btn-hero">{bruiser.name}</span>}
              </button>
            </PromptActionSlot>

            <PromptActionSlot>
              <button className="door-btn" disabled={busy} onClick={click(closeDoorPrompt)}>
                <span className="door-btn-main">Отойти</span>
              </button>
            </PromptActionSlot>
          </div>
        </div>
      </div>
    </div>
  );
}
