import { useEffect, useRef, useState } from 'react';
import { useGame } from '../engine/state';
import { playSfx } from '../engine/audio';
import { isValidAllyPortraitTarget, useCombatUi } from '../engine/combatUi';
import { Portrait, PORTRAIT_SIZE_PARTY } from '../party/portraits';
import { CLASSES } from '../data/classes';
import { ENEMIES } from '../data/enemies';
import { DTYPE_COLOR } from '../combat/damage';
import { usePresence, UI_POP_EXIT_MS } from './usePresence';

const PORTRAIT_SIZE = PORTRAIT_SIZE_PARTY;
const REST_FLASH_MS = 900;

function pluralRounds(n: number): string {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return 'раунд';
  if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return 'раунда';
  return 'раундов';
}

/** Human-readable status list for the hover tip. Extend as new effects land. */
function statusEffects(
  c: {
    status: string;
    stunned: number;
    shield: number;
    atkBuff: { amount: number; turns: number } | null;
    defBuff: { amount: number; turns: number } | null;
    forcedDefend: boolean;
    poison: { turns: number; power: number } | null;
  },
  markedBy?: string | null,
): { text: string; bad: boolean }[] {
  if (c.status === 'dead') return [{ text: 'Мёртв', bad: true }];
  if (c.status === 'unconscious') return [{ text: 'Без сознания', bad: true }];
  const fx: { text: string; bad: boolean }[] = [];
  if (markedBy) fx.push({ text: `Под угрозой: ${markedBy}`, bad: true });
  if (c.forcedDefend) fx.push({ text: 'Ужас: пропустит ход', bad: true });
  if (c.stunned > 0) fx.push({ text: `Оглушён: ${c.stunned} ${pluralRounds(c.stunned)}`, bad: true });
  if (c.poison && c.poison.turns > 0) fx.push({ text: `Яд: ${c.poison.power}/ход, ${c.poison.turns} ${pluralRounds(c.poison.turns)}`, bad: true });
  if (c.shield > 0) fx.push({ text: `Щит: ${c.shield}`, bad: false });
  if (c.atkBuff && c.atkBuff.turns > 0) {
    if (c.atkBuff.amount < 0) {
      fx.push({
        text: `Печать слабости: ${c.atkBuff.amount} атк (${c.atkBuff.turns} ${pluralRounds(c.atkBuff.turns)})`,
        bad: true,
      });
    } else {
      fx.push({
        text: `Благословение: +${c.atkBuff.amount} атк (${c.atkBuff.turns} ${pluralRounds(c.atkBuff.turns)})`,
        bad: false,
      });
    }
  }
  if (c.defBuff && c.defBuff.turns > 0) {
    if (c.defBuff.amount < 0) {
      fx.push({
        text: `Коррозия: ${c.defBuff.amount} защ (${c.defBuff.turns} ${pluralRounds(c.defBuff.turns)})`,
        bad: true,
      });
    } else {
      fx.push({
        text: `Защита: +${c.defBuff.amount} защ (${c.defBuff.turns} ${pluralRounds(c.defBuff.turns)})`,
        bad: false,
      });
    }
  }
  return fx.length ? fx : [{ text: 'В порядке', bad: false }];
}

export function PartyHud() {
  const party = useGame((s) => s.party);
  const combat = useGame((s) => s.combat);
  const enemies = useGame((s) => s.enemies);
  const defending = useGame((s) => s.defending);
  const lastRestAt = useGame((s) => s.lastRestAt);
  const lastLevelUpAt = useGame((s) => s.lastLevelUpAt);
  const lastLevelUpName = useGame((s) => s.lastLevelUpName);
  const damageFx = useGame((s) => s.damageFx);
  const openOverlayForHero = useGame((s) => s.openOverlayForHero);
  const performHeroSpell = useGame((s) => s.performHeroSpell);
  const performHeroItem = useGame((s) => s.performHeroItem);
  const performHeroAction = useGame((s) => s.performHeroAction);
  const allyTarget = useCombatUi((s) => s.allyTarget);
  const finishAllyTarget = useCombatUi((s) => s.finishAllyTarget);
  const [restFlashKey, setRestFlashKey] = useState<number | null>(null);
  const [popupHeroId, setPopupHeroId] = useState<string | null>(null);
  const [hoverHeroId, setHoverHeroId] = useState<string | null>(null);
  const popupRef = useRef<HTMLDivElement | null>(null);
  const { shown: popupShownId, phase: popupPhase } = usePresence(popupHeroId, UI_POP_EXIT_MS);

  const closeHeroPopup = (opts?: { silent?: boolean }) => {
    if (!popupHeroId) return;
    if (!opts?.silent) playSfx('ui_click');
    setPopupHeroId(null);
  };

  useEffect(() => {
    if (lastRestAt == null) return;
    setRestFlashKey(lastRestAt);
    const t = setTimeout(() => setRestFlashKey(null), REST_FLASH_MS);
    return () => clearTimeout(t);
  }, [lastRestAt]);

  // Don't leave an inventory popup open over a cast-target prompt.
  useEffect(() => {
    if (allyTarget) setPopupHeroId(null);
  }, [allyTarget]);

  // Close popup on outside click or Esc. The open hero's whole card counts as
  // "inside" so a second portrait tap toggles closed instead of close→reopen.
  useEffect(() => {
    if (!popupHeroId) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (popupRef.current?.contains(t)) return;
      const card = document.querySelector(`.member-card[data-hero-id="${CSS.escape(popupHeroId)}"]`);
      if (card?.contains(t)) return;
      closeHeroPopup();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeHeroPopup();
    };
    const t = setTimeout(() => {
      window.addEventListener('mousedown', onDown);
      window.addEventListener('keydown', onKey);
    }, 0);
    return () => {
      clearTimeout(t);
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [popupHeroId]);

  if (!party) return null;

  const activeRef = combat?.turnOrder[combat.activeIdx];
  const activeHeroId =
    combat?.awaitingHero && activeRef?.kind === 'hero' ? activeRef.id : null;

  return (
    <div className="party-hud">
      {party.map((c, idx) => {
        const hpPct = Math.max(0, (c.hp / c.hpMax) * 100);
        const manaPct = c.manaMax > 0 ? Math.max(0, (c.mana / c.manaMax) * 100) : 0;
        const active = c.id === activeHeroId;
        const isDefending = defending.has(c.id);
        // Derive from enemy windup so the mark stays in sync without a hero status field.
        const markSource = combat
          ? enemies.find((e) => e.hp > 0 && e.windup?.targetId === c.id)
          : undefined;
        const markedBy = markSource
          ? (ENEMIES[markSource.type].actions?.find((a) => a.kind === markSource.windup!.action)?.telegraph
            ?? 'ТЯЖЁЛЫЙ УДАР')
          : null;
        const flashing = restFlashKey != null && c.status !== 'dead';
        // Golden flash pulse if THIS hero just levelled up.
        const justLeveled =
          lastLevelUpAt != null &&
          lastLevelUpName === c.name &&
          performance.now() - lastLevelUpAt < 1200;
        // Most recent damage event for this hero (drives flash + shake).
        let lastHit = null as (typeof damageFx)[number] | null;
        for (const d of damageFx) if (d.partyIdx === idx) lastHit = d;
        const hurt = lastHit != null && performance.now() - lastHit.t0 < (lastHit.crit ? 320 : 300);
        const castTargetable = isValidAllyPortraitTarget(allyTarget, c.status);
        const cls = `member-card status-${c.status}${active ? ' active' : ''}${
          isDefending ? ' defending' : ''
        }${markedBy ? ' marked' : ''}${flashing ? ' resting' : ''}${justLeveled ? ' leveled' : ''}${hurt ? ' hurt' : ''}${hurt && lastHit?.crit ? ' hurt-crit' : ''}${
          castTargetable ? ' cast-targetable' : ''
        }`;
        const isPopupOpen = popupHeroId === c.id;
        const showPopup = popupShownId === c.id;

        const onPortraitClick = () => {
          if (allyTarget) {
            if (!isValidAllyPortraitTarget(allyTarget, c.status)) return;
            playSfx('ui_click');
            if (allyTarget.kind === 'spell') {
              performHeroSpell(allyTarget.spellId, c.id);
            } else if (allyTarget.kind === 'item') {
              performHeroItem(allyTarget.itemId, c.id);
            } else {
              performHeroAction('defend', undefined, c.id);
            }
            finishAllyTarget();
            return;
          }
          if (c.status === 'dead') return; // can't open menus for dead heroes
          if (isPopupOpen) {
            closeHeroPopup();
            return;
          }
          playSfx('ui_open');
          setPopupHeroId(c.id);
        };

        return (
          <div
            key={c.id}
            className={cls}
            data-hero-id={c.id}
            onMouseEnter={() => setHoverHeroId(c.id)}
            onMouseLeave={() => setHoverHeroId((h) => (h === c.id ? null : h))}
          >
            {hoverHeroId === c.id && !showPopup && !allyTarget && (
              <div className="status-tip">
                {statusEffects(c, markedBy).map((e, i) => (
                  <span key={i} className={e.bad ? 'bad' : 'ok'}>{e.text}</span>
                ))}
              </div>
            )}
            <div className="member-meta">
              <span className="member-name">{c.name}</span>
              <span className="member-class">
                {CLASSES[c.classId].name} · ур.{c.level}
              </span>
            </div>
            <button
              type="button"
              className="member-frame"
              onClick={onPortraitClick}
              aria-label={
                castTargetable
                  ? `Выбрать целью: ${c.name}`
                  : `Меню героя ${c.name}`
              }
            >
              <Portrait
                classId={c.classId}
                gender={c.gender}
                portraitId={c.portraitId}
                size={PORTRAIT_SIZE}
              />
              <div className="member-badges">
                {c.status === 'unconscious' && <span className="member-badge ko">✖</span>}
                {c.status === 'dead' && <span className="member-badge ko">☠</span>}
                {markedBy && (
                  <span className="member-badge marked" title={markedBy}>
                    ◎
                  </span>
                )}
                {c.stunned > 0 && <span className="member-badge stun">⚡{c.stunned}</span>}
                {c.poison && c.poison.turns > 0 && <span className="member-badge poison" title={`Яд: ${c.poison.power}/ход`}>☣{c.poison.turns}</span>}
                {c.shield > 0 && <span className="member-badge shield" title={`Щит: ${c.shield}`}>⛨{c.shield}</span>}
                {c.atkBuff && c.atkBuff.turns > 0 && c.atkBuff.amount < 0 && (
                  <span className="member-badge curse" title={`Печать слабости: ${c.atkBuff.amount} к атаке`}>
                    ⬇{Math.abs(c.atkBuff.amount)}
                  </span>
                )}
                {c.atkBuff && c.atkBuff.turns > 0 && c.atkBuff.amount > 0 && (
                  <span className="member-badge buff" title={`+${c.atkBuff.amount} к атаке`}>
                    ⤊{c.atkBuff.amount}
                  </span>
                )}
                {c.defBuff && c.defBuff.turns > 0 && c.defBuff.amount < 0 && (
                  <span className="member-badge corrode" title={`Коррозия: ${c.defBuff.amount} к защите`}>
                    ⬇{Math.abs(c.defBuff.amount)}
                  </span>
                )}
                {c.forcedDefend && (
                  <span className="member-badge fear" title="Ужас: пропустит ход">
                    ☠
                  </span>
                )}
                {isDefending && <span className="member-badge defend">⛨</span>}
              </div>
              {lastHit && (
                <span
                  key={lastHit.id}
                  className={`hit-flash${lastHit.crit ? ' crit' : ''}`}
                  style={
                    lastHit.crit
                      ? undefined
                      : { ['--hit-color' as string]: DTYPE_COLOR[lastHit.dtype] }
                  }
                />
              )}
            </button>
            <div className="member-bars">
              <div className="bar hp">
                <div className="fill ghost" style={{ width: `${hpPct}%` }} />
                <div className="fill" style={{ width: `${hpPct}%` }} />
                <span>{c.hp}/{c.hpMax}</span>
              </div>
              {c.manaMax > 0 ? (
                <div className="bar mana">
                  <div className="fill" style={{ width: `${manaPct}%` }} />
                  <span>{c.mana}/{c.manaMax}</span>
                </div>
              ) : (
                <div className="bar mana empty" aria-hidden="true" />
              )}
            </div>
            {showPopup && (
              <div
                className={`hero-popup ${popupPhase}`}
                ref={popupRef}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="hero-popup-title">{c.name}</div>
                <button
                  type="button"
                  className="settings-item"
                  onClick={() => {
                    openOverlayForHero('inventory', idx);
                    closeHeroPopup({ silent: true });
                  }}
                >
                  Инвентарь
                </button>
                <button
                  type="button"
                  className="settings-item"
                  onClick={() => {
                    openOverlayForHero('character', idx);
                    closeHeroPopup({ silent: true });
                  }}
                >
                  Характеристики
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
