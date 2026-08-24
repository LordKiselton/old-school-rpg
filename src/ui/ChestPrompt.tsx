/**
 * Interaction modal for locked / trapped chests. Skill-check world effects
 * apply only after the strip reveal.
 *
 * Actions that cannot apply to this chest state are omitted (disarm with no
 * trap, force with an open lock). “Unavailable right now” (no rogue) stays
 * mounted and disabled within a given state.
 */
import { useEffect, useRef, useState } from 'react';
import { assetUrl } from '../engine/asset-url';
import { useGame } from '../engine/state';
import { playSfx } from '../engine/audio';
import { PROPS } from '../data/props';
import {
  bestRogue,
  bestBruiser,
  successChance,
  LOCK_DC,
  TRAP_DC,
  FORCE_DC,
  type SkillCheckResult,
} from '../data/skills';
import { usePresence, OVERLAY_EXIT_MS } from './usePresence';
import { CheckStrip, type CheckStripPlay } from './CheckStrip';
import { PromptActionSlot } from './PromptActionSlot';

type View = {
  broken: boolean;
  trapActive: boolean;
  locked: boolean;
  trappedEver: boolean;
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

function chestBlurb(v: View): string {
  const parts: string[] = [];
  if (v.trapActive) parts.push('⚠ На крышке — скрытый механизм ловушки.');
  if (v.broken) parts.push('Замок заклинило намертво — отмычка больше не возьмёт.');
  else if (v.locked) parts.push('Заперт на замок.');
  else parts.push('Замок вскрыт.');
  if (!v.trapActive && v.trappedEver) parts.push('Ловушка обезврежена.');
  return parts.join(' ');
}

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
  const resolveSkillCheck = useGame((s) => s.resolveSkillCheck);

  const [play, setPlay] = useState<CheckStripPlay | null>(null);
  const [busy, setBusy] = useState(false);
  const [frozen, setFrozen] = useState<View | null>(null);
  const [stripDc, setStripDc] = useState(LOCK_DC);
  const [stripLabel, setStripLabel] = useState('Ловкость');
  const pendingRef = useRef<SkillCheckResult | null>(null);

  useEffect(() => {
    setPlay(null);
    setBusy(false);
    setFrozen(null);
    pendingRef.current = null;
  }, [chestPromptId]);

  useEffect(() => {
    if (!chestPromptId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [chestPromptId, close, busy]);

  if (!chestPromptId || !party) return null;
  const prop = props.find((p) => p.id === chestPromptId);
  if (!prop || prop.type !== 'chest' || prop.opened) return null;

  const def = PROPS.chest;
  const rogue = bestRogue(party);
  const bruiser = bestBruiser(party);

  const live: View = {
    broken: !!prop.lockBroken,
    trapActive: !!prop.trapped && !prop.disarmed,
    locked: !!prop.locked,
    trappedEver: !!prop.trapped,
  };
  const v = frozen ?? live;
  const canOpen = !v.locked && !v.broken && !v.trapActive;
  const sealed = v.locked || v.broken;
  const canRisk = !canOpen && !sealed && v.trapActive;
  const canDisarm = !v.broken && v.trapActive;
  const canPick = !v.broken && v.locked;

  const showDisarm = v.trapActive;
  const showRisk = v.trapActive && !sealed;
  const showPick = v.locked && !v.broken;
  const showForce = sealed;
  const showCheck = showDisarm || showPick || showForce;

  const previewDc = v.trapActive && !v.broken && !v.locked ? TRAP_DC
    : v.locked && !v.broken ? LOCK_DC
      : FORCE_DC;
  const previewLabel = previewDc === FORCE_DC ? 'Сила' : 'Ловкость';

  const click = (fn: () => void) => () => {
    if (busy) return;
    playSfx('ui_click');
    fn();
  };

  const runCheck = (r: SkillCheckResult) => {
    const next = toPlay(r);
    if (!next || !r.check) return;
    setFrozen(live);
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

  const disarmTitle = !canDisarm
    ? (v.broken ? 'Замок заклинило' : 'Ловушки нет')
    : !rogue
      ? 'Нужен плут'
      : `Шанс ${successChance(rogue.attributes.dex, TRAP_DC)}%`;
  const pickTitle = !canPick
    ? (v.broken ? 'Замок заклинило' : 'Уже открыт')
    : !rogue
      ? 'Нужен плут'
      : `Один шанс: ${successChance(rogue.attributes.dex, LOCK_DC)}%`;
  const forceTitle = !sealed
    ? 'Замок не мешает'
    : !bruiser
      ? 'Некому ломать'
      : `Шанс ${successChance(bruiser.attributes.str, FORCE_DC)}%${v.trapActive ? ' — ловушка сработает' : ''}`;

  return (
    <div className={`overlay-root ${phase}`} onClick={click(close)}>
      <div className="door-prompt interact-prompt" onClick={(e) => e.stopPropagation()}>
        <div className="door-prompt-art">
          <img src={assetUrl(def.spritePath)} alt="" />
        </div>
        <div className="door-prompt-body">
          <h2>Сундук</h2>
          <p className="door-prompt-text">{chestBlurb(v)}</p>

          <div className={`check-strip-slot${showCheck ? '' : ' is-hidden'}`}>
            {showCheck && (
              <CheckStrip
                dc={play ? stripDc : previewDc}
                statLabel={play ? stripLabel : previewLabel}
                play={play}
                onDone={onStripDone}
              />
            )}
          </div>

          <div className="door-prompt-buttons">
            <PromptActionSlot when={showDisarm}>
              <button
                className="door-btn"
                disabled={!canDisarm || !rogue || busy}
                title={disarmTitle}
                onClick={click(() => runCheck(disarmTrap(prop.id)))}
              >
                <span className="door-btn-main">
                  Обезвредить ловушку
                  {canDisarm && rogue && (
                    <span className="chest-chance"> {successChance(rogue.attributes.dex, TRAP_DC)}%</span>
                  )}
                </span>
                {canDisarm && rogue && <span className="door-btn-hero">{rogue.name}</span>}
              </button>
            </PromptActionSlot>

            <PromptActionSlot when={showPick}>
              <button
                className="door-btn"
                disabled={!canPick || !rogue || busy}
                title={pickTitle}
                onClick={click(() => runCheck(pickLock(prop.id)))}
              >
                <span className="door-btn-main">
                  Взломать замок
                  {canPick && rogue && (
                    <span className="chest-chance"> {successChance(rogue.attributes.dex, LOCK_DC)}%</span>
                  )}
                </span>
                {canPick && rogue && <span className="door-btn-hero">{rogue.name}</span>}
              </button>
            </PromptActionSlot>

            <PromptActionSlot>
              <button
                className="door-btn primary"
                disabled={!canOpen || busy}
                title={canOpen ? '' : 'Сначала снимите замок и ловушку'}
                onClick={click(() => { openChest(prop.id); close(); })}
              >
                <span className="door-btn-main">Открыть</span>
              </button>
            </PromptActionSlot>

            <PromptActionSlot when={showRisk}>
              <button
                className="door-btn risky"
                disabled={!canRisk || busy}
                title={
                  canRisk
                    ? 'Открыть, не обезвредив — ловушка сработает'
                    : 'Нет активной ловушки на открытой крышке'
                }
                onClick={click(() => { openChest(prop.id); close(); })}
              >
                <span className="door-btn-main">Рискнуть · открыть с ловушкой</span>
              </button>
            </PromptActionSlot>

            <PromptActionSlot when={showForce}>
              <button
                className="door-btn risky"
                disabled={!bruiser || busy}
                title={forceTitle}
                onClick={click(() => runCheck(forceChest(prop.id)))}
              >
                <span className="door-btn-main">
                  Выломать силой
                  {bruiser && (
                    <span className="chest-chance"> {successChance(bruiser.attributes.str, FORCE_DC)}%</span>
                  )}
                </span>
                {bruiser && <span className="door-btn-hero">{bruiser.name}</span>}
              </button>
            </PromptActionSlot>

            <PromptActionSlot>
              <button className="door-btn" disabled={busy} onClick={click(close)}>
                <span className="door-btn-main">Отойти</span>
              </button>
            </PromptActionSlot>
          </div>
        </div>
      </div>
    </div>
  );
}
