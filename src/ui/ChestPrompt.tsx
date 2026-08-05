/**
 * Interaction modal for locked / trapped chests. Skill-check world effects
 * apply only after the strip reveal; action buttons swap via ui-pop.
 */
import { useEffect, useRef, useState } from 'react';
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

  return (
    <div className={`overlay-root ${phase}`} onClick={click(close)}>
      <div className="door-prompt" onClick={(e) => e.stopPropagation()}>
        <div className="door-prompt-art">
          <img src={def.spritePath} alt="" />
        </div>
        <div className="door-prompt-body">
          <h2>Сундук</h2>
          <p className="door-prompt-text">{chestBlurb(v)}</p>

          <div className="check-strip-slot">
            <CheckStrip
              dc={play ? stripDc : previewDc}
              statLabel={play ? stripLabel : previewLabel}
              play={play}
              onDone={onStripDone}
            />
          </div>

          <div className="door-prompt-buttons">
            <PromptActionSlot id="chest-disarm" active={!v.broken && v.trapActive}>
              <button
                className="door-btn"
                disabled={!rogue || busy}
                title={rogue ? `Шанс ${successChance(rogue.attributes.dex, TRAP_DC)}%` : 'Нужен плут'}
                onClick={click(() => runCheck(disarmTrap(prop.id)))}
              >
                <span className="door-btn-main">
                  Обезвредить ловушку
                  {rogue && <span className="chest-chance"> {successChance(rogue.attributes.dex, TRAP_DC)}%</span>}
                </span>
                {rogue && <span className="door-btn-hero">{rogue.name}</span>}
              </button>
            </PromptActionSlot>

            <PromptActionSlot id="chest-pick" active={!v.broken && v.locked}>
              <button
                className="door-btn"
                disabled={!rogue || busy}
                title={rogue ? `Один шанс: ${successChance(rogue.attributes.dex, LOCK_DC)}%` : 'Нужен плут'}
                onClick={click(() => runCheck(pickLock(prop.id)))}
              >
                <span className="door-btn-main">
                  Взломать замок
                  {rogue && <span className="chest-chance"> {successChance(rogue.attributes.dex, LOCK_DC)}%</span>}
                </span>
                {rogue && <span className="door-btn-hero">{rogue.name}</span>}
              </button>
            </PromptActionSlot>

            <PromptActionSlot id="chest-open" active={canOpen}>
              <button
                className="door-btn primary"
                disabled={busy}
                onClick={click(() => { openChest(prop.id); close(); })}
              >
                <span className="door-btn-main">Открыть</span>
              </button>
            </PromptActionSlot>

            <PromptActionSlot id="chest-risk" active={!canOpen && !sealed && v.trapActive}>
              <button
                className="door-btn risky"
                disabled={busy}
                onClick={click(() => { openChest(prop.id); close(); })}
                title="Открыть, не обезвредив — ловушка сработает"
              >
                <span className="door-btn-main">Рискнуть · открыть с ловушкой</span>
              </button>
            </PromptActionSlot>

            <PromptActionSlot id="chest-force" active={sealed}>
              <button
                className="door-btn risky"
                disabled={!bruiser || busy}
                title={
                  bruiser
                    ? `Шанс ${successChance(bruiser.attributes.str, FORCE_DC)}%${v.trapActive ? ' — ловушка сработает' : ''}`
                    : 'Некому ломать'
                }
                onClick={click(() => runCheck(forceChest(prop.id)))}
              >
                <span className="door-btn-main">
                  Выломать силой
                  {bruiser && <span className="chest-chance"> {successChance(bruiser.attributes.str, FORCE_DC)}%</span>}
                </span>
                {bruiser && <span className="door-btn-hero">{bruiser.name}</span>}
              </button>
            </PromptActionSlot>

            <PromptActionSlot id="chest-leave" active>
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
