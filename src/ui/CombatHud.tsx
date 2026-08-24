import { useState, useEffect, useRef, useCallback } from 'react';
import { useGame } from '../engine/state';
import { playSfx } from '../engine/audio';
import { onVictoryHaulDismissed } from '../engine/audio-flow';
import { useCombatUi } from '../engine/combatUi';
import { VfxOverlay } from './VfxOverlay';
import { GameBanner } from './GameBanner';
import { loadSave } from '../engine/save';
import { ITEMS, type ItemId } from '../data/items';
import { SPELLS, type SpellId } from '../data/spells';
import { ENEMIES } from '../data/enemies';
import type { Enemy } from '../world/enemy';
import { projectToView, enemyVisualPos } from '../engine/projection';
import { hitChance, getCritChance, activeManaTax } from '../combat/engine';
import { ItemIcon } from './ItemIcon';
import { SpellIcon } from './SpellIcon';
import { Portrait } from '../party/portraits';
import { ViewportPicker } from './ViewportPicker';
import { HaulList } from './HaulList';
import { EnemyInfoPanel } from './EnemyInfoPanel';
import { SpellLabPanel } from './SpellLabPanel';
import { EnemyLabPanel } from './EnemyLabPanel';
import { usePresence, UI_POP_EXIT_MS } from './usePresence';
import { useEnterConfirm } from './useEnterConfirm';
import {
  canInspectAny,
  isTypeFullyKnown,
} from '../data/bestiary';
import { heroHasCleanableAilment } from '../data/combat-skills';

const ACTION_ICON = {
  attack: '⚔',
  defend: '⛨',
  inspect: '✧',
  mark: '◎',
  cleanse: '✚',
  cast: '✦',
  item: '⚗',
};

type CastFlow =
  | null
  | { phase: 'spell-list' }
  | { phase: 'pick-target'; spellId: SpellId }
  | { phase: 'item-list' }
  | { phase: 'item-target'; itemId: ItemId }
  | { phase: 'guard-target' }
  | { phase: 'inspect-target' }
  | { phase: 'mark-target' }
  | { phase: 'cleanse-target' };

type EnemyStatusKind = 'threat' | 'ward' | 'broken' | 'info';

/** Durable enemy states that change player decisions. Telegraphed attacks stay
 *  on the separate intent line; this list is for ongoing combat conditions. */
function enemyCombatStatuses(e: Enemy): { text: string; kind: EnemyStatusKind }[] {
  const def = ENEMIES[e.type];
  const statuses: { text: string; kind: EnemyStatusKind }[] = [];
  if (e.guardBonus > 0) {
    statuses.push({ text: 'СТОЙКА · КОНТРУДАР', kind: 'ward' });
  }
  if (e.tempDefenseMod < 0) {
    statuses.push({ text: 'ПОТЕРЯ РАВНОВЕСИЯ', kind: 'broken' });
  }
  if (e.phase > 0) {
    statuses.push({ text: 'ПАНЦИРЬ ОТКРЫТ', kind: 'threat' });
  }
  if ((def.manaTax ?? 0) > 0) {
    statuses.push({ text: `АУРА · +${def.manaTax} МАНЫ`, kind: 'threat' });
  }
  if (def.split && !e.splitUsed) {
    statuses.push({ text: 'ДЕЛЕНИЕ', kind: 'info' });
  }
  if (e.lifestealOverride != null) {
    statuses.push({ text: 'ЖАЖДА', kind: 'threat' });
  } else if ((def.lifesteal ?? 0) > 0) {
    statuses.push({ text: 'ВАМПИРИЗМ', kind: 'info' });
  }
  if (def.shell) {
    statuses.push(
      e.shellBroken
        ? { text: 'КАМЕНЬ РАСКОЛОТ', kind: 'broken' }
        : { text: 'КАМЕННАЯ ОБОЛОЧКА', kind: 'ward' },
    );
  }
  if (def.regeneration) {
    statuses.push(
      e.regenBlockedTurns > 0
        ? { text: `РЕГЕН ОСТАНОВЛЕНА · ${e.regenBlockedTurns}`, kind: 'broken' }
        : { text: 'РЕГЕНЕРАЦИЯ', kind: 'info' },
    );
  }
  return statuses;
}

/** Per-frame timestamp while `active` — lets the DOM enemy overlays (HP bars)
 *  re-project each frame so they follow the sprite's slide & attack lunge. */
function useRafNow(active: boolean): number {
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    if (!active) return;
    let raf = 0;
    const tick = () => { setNow(performance.now()); raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active]);
  return now;
}

export function CombatHud() {
  const combat = useGame((s) => s.combat);
  const party = useGame((s) => s.party);
  const enemies = useGame((s) => s.enemies);
  const performAction = useGame((s) => s.performHeroAction);
  const performSpell = useGame((s) => s.performHeroSpell);
  const performItem = useGame((s) => s.performHeroItem);
  const inventory = useGame((s) => s.inventory);
  const endCombat = useGame((s) => s.endCombat);
  const returnToMenu = useGame((s) => s.returnToMenu);
  const setHoveredEnemy = useGame((s) => s.setHoveredEnemy);
  const hoveredEnemyId = useGame((s) => s.hoveredEnemyId);
  const bestiaryKnowledge = useGame((s) => s.bestiaryKnowledge);
  const visual = useGame((s) => s.visual);
  const animNow = useRafNow(useGame((s) => s.combat != null));
  const loadFromSave = useGame((s) => s.loadFromSave);
  const setScene = useGame((s) => s.setScene);
  const restartRunWithParty = useGame((s) => s.restartRunWithParty);
  const [castFlow, setCastFlow] = useState<CastFlow>(null);
  const [selectedEnemyId, setSelectedEnemyId] = useState<string | null>(null);
  const logRef = useRef<HTMLDivElement | null>(null);

  // Let PartyHud close this flyout after a portrait confirm.
  useEffect(() => {
    useCombatUi.getState().registerClearCastFlow(() => setCastFlow(null));
    return () => {
      useCombatUi.getState().registerClearCastFlow(null);
      useCombatUi.getState().setAllyTarget(null);
    };
  }, []);

  // Esc closes an open cast/item submenu before settings (handled in input.ts).
  useEffect(() => {
    if (!castFlow) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      playSfx('ui_click');
      setCastFlow(null);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [castFlow]);

  // Mirror ally-pick phases into the shared store (portrait tap-to-target).
  useEffect(() => {
    const setAllyTarget = useCombatUi.getState().setAllyTarget;
    if (!combat?.awaitingHero || !castFlow) {
      setAllyTarget(null);
      return;
    }
    if (castFlow.phase === 'pick-target') {
      const sp = SPELLS[castFlow.spellId];
      if (sp?.target === 'ally') {
        setAllyTarget({ kind: 'spell', spellId: castFlow.spellId, allow: 'living' });
      } else if (sp?.target === 'dead-ally') {
        setAllyTarget({ kind: 'spell', spellId: castFlow.spellId, allow: 'downed' });
      } else {
        setAllyTarget(null);
      }
      return;
    }
    if (castFlow.phase === 'item-target') {
      setAllyTarget({ kind: 'item', itemId: castFlow.itemId });
      return;
    }
    if (castFlow.phase === 'guard-target') {
      setAllyTarget({ kind: 'guard' });
      return;
    }
    setAllyTarget(null);
  }, [castFlow, combat?.awaitingHero]);

  // Keep the combat log pinned to the newest entry as lines stream in.
  const logLen = combat?.log.length ?? 0;
  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [logLen]);

  // Drop the hover silhouette when it's no longer the player's decision phase
  // (the picker layer goes inert on the enemy's turn, so it can't clear it).
  const awaitingHero = combat?.awaitingHero;
  useEffect(() => {
    if (!awaitingHero) setHoveredEnemy(null);
  }, [awaitingHero, setHoveredEnemy]);

  const hasSave = loadSave() != null;
  const onWakeAtCampfire = () => {
    playSfx('ui_click');
    if (loadFromSave()) setScene('dungeon');
    else returnToMenu();
  };
  const onRestartRun = () => {
    playSfx('ui_click');
    restartRunWithParty();
  };

  const onVictoryContinue = useCallback(() => {
    playSfx('ui_click');
    const levelUps = combat?.loot.levelUps ?? [];
    const prevOffer = useGame.getState().pendingLevelUpOffer ?? [];
    const hasLevelUp = levelUps.length > 0 || prevOffer.length > 0;
    onVictoryHaulDismissed(hasLevelUp);
    endCombat();
  }, [combat?.loot.levelUps, endCombat]);

  useEnterConfirm(
    onVictoryContinue,
    !!combat && !combat.labMode && combat.ended === 'victory',
  );

  // Keep combat controls mounted through ui-pop-out when the fight ends (victory
  // / wipe panel takes over). NavBar does the reverse swap on the adventure side.
  const { shown: controlsShown, phase: controlsPhase } = usePresence(
    combat != null && !combat.ended ? 'controls' : null,
    UI_POP_EXIT_MS,
  );

  if (!combat || !party) return null;

  const labMode = !!combat.labMode;
  const activeRef = combat.turnOrder[combat.activeIdx];
  const activeHero =
    activeRef?.kind === 'hero' ? party.find((c) => c.id === activeRef.id) : null;
  const showActionMenu = !labMode && combat.awaitingHero && !!activeHero && !combat.ended;
  const ended = labMode ? null : combat.ended;
  // True ONLY when the current actor is an enemy — not during the brief gap
  // between two heroes' turns (action resolving), so the panel doesn't flash
  // "Ход врага" on a hero→hero handover.
  const activeIsEnemy = !ended && activeRef?.kind === 'enemy';

  // Reset cast flow when it's no longer hero's turn
  if (!combat.awaitingHero && castFlow) {
    setCastFlow(null);
  }

  // Cast availability — knows any spell, has mana for at least one
  const manaTax = activeManaTax(enemies);
  const heroSpells = activeHero?.spells.map((id) => SPELLS[id]).filter(Boolean) ?? [];
  const canCast =
    heroSpells.length > 0 && !!activeHero && heroSpells.some((sp) => activeHero.mana >= sp.manaCost + manaTax);

  // Item use availability — any consumable in inventory
  const consumables = inventory.filter((st) => {
    const def = ITEMS[st.itemId];
    return def.consumeEffect != null && st.count > 0;
  });
  const canUseItem = consumables.length > 0;

  // Targets for pick-target phase
  const aliveAllies = party.filter((c) => c.status !== 'dead');
  const slottedEnemies = combat.frontSlots
    .map((sl) => sl.enemyId)
    .filter(Boolean)
    .map((id) => enemies.find((e) => e.id === id))
    .filter((e): e is typeof enemies[number] => !!e && e.hp > 0);

  // All living foes in this fight (front + waiting / summons) — Inspect list.
  const fightingEnemies = combat.turnOrder
    .filter((r) => r.kind === 'enemy')
    .map((r) => enemies.find((e) => e.id === r.id))
    .filter((e): e is typeof enemies[number] => !!e && e.hp > 0);

  // Currently-targeted enemy: the clicked one if still alive & slotted, else
  // the front-most. Drives melee attacks and single-target enemy spells.
  const slottedIds = slottedEnemies.map((e) => e.id);
  const fightingIds = fightingEnemies.map((e) => e.id);
  const targetId =
    selectedEnemyId && slottedIds.includes(selectedEnemyId)
      ? selectedEnemyId
      : slottedIds[0] ?? null;

  // Info panel focus: selected → hovered → first living in the fight.
  const infoFocusId =
    (selectedEnemyId && fightingIds.includes(selectedEnemyId) && selectedEnemyId)
    || (hoveredEnemyId && fightingIds.includes(hoveredEnemyId) && hoveredEnemyId)
    || fightingIds[0]
    || null;

  const inspectTypes = fightingEnemies.map((e) => e.type);
  const canInspect = canInspectAny(bestiaryKnowledge, inspectTypes);
  const canCleanse = aliveAllies.some(heroHasCleanableAilment);
  const isMage = activeHero?.classId === 'mage';
  const isRogue = activeHero?.classId === 'rogue';
  const isCleric = activeHero?.classId === 'cleric';
  const hunterMark = combat.hunterMark;

  // Enemies are clickable for targeting throughout the hero's decision phase
  // (main menu or any sub-menu).
  const heroDeciding = combat.awaitingHero && !!activeHero && !combat.ended;
  const enemiesClickable = heroDeciding;
  const onEnemyClick = (id: string) => {
    // Inspect mode: click a living foe in the scene to study them.
    if (castFlow?.phase === 'inspect-target') {
      const foe = fightingEnemies.find((e) => e.id === id);
      if (!foe) return;
      setSelectedEnemyId(id);
      if (isTypeFullyKnown(bestiaryKnowledge, foe.type)) return;
      playSfx('ui_click');
      performAction('inspect', id);
      setCastFlow(null);
      return;
    }
    // Mark mode: click a foe to paint the hunter's mark.
    if (castFlow?.phase === 'mark-target') {
      const foe = fightingEnemies.find((e) => e.id === id);
      if (!foe) return;
      setSelectedEnemyId(id);
      playSfx('ui_click');
      performAction('mark', id);
      setCastFlow(null);
      return;
    }
    // On the main action menu, a second click on the already-selected enemy
    // performs a basic attack; a first click just selects it.
    if (showActionMenu && !castFlow) {
      if (id === targetId) performAction('attack', id);
      else setSelectedEnemyId(id);
    } else {
      setSelectedEnemyId(id);
    }
  };

  return (
    <>
      <VfxOverlay />
      <GameBanner />

      {/* Enemy HP bars + click-to-target overlays. The layer is CSS-sized to
          match the letterboxed canvas; children are positioned by logical
          fractions (in %), so everything stays aligned at any aspect ratio. */}
      <div className="combat-overlay-layer">
        {combat.frontSlots.map((sl) => {
          if (!sl.enemyId) return null;
          const e = enemies.find((en) => en.id === sl.enemyId && en.hp > 0);
          if (!e) return null;
          const vp = enemyVisualPos(e, animNow);
          const proj = projectToView(vp.x, vp.y, visual.x, visual.y, visual.angle);
          if (!proj) return null;
          const hpPct = Math.max(0, (e.hp / e.hpMax) * 100);
          const isTarget = enemiesClickable && e.id === targetId;
          const def = ENEMIES[e.type];
          const intent = e.windup
            ? `${def.actions?.find((action) => action.kind === e.windup!.action)?.telegraph ?? 'ТЯЖЁЛЫЙ УДАР'} → ${party?.find((hero) => hero.id === e.windup!.targetId)?.name ?? 'цель'}`
            : null;
          const statuses = enemyCombatStatuses(e);
          // On the basic-attack decision (target highlighted, no sub-menu open),
          // show the active hero's melee odds against this foe.
          const odds = isTarget && activeHero && showActionMenu && !castFlow
            ? { hit: Math.round(hitChance(activeHero, e) * 100), crit: getCritChance(activeHero) }
            : null;
          const leftPct = proj.fracX * 100;
          // HP bar sits just above the head; clamp so a huge near sprite's bar
          // doesn't fly off the top of the screen.
          const barTopPct = Math.max(3, 50 - proj.sizeFrac * 50 - 2);
          return (
            <div
              key={e.id}
              className={`enemy-overlay${enemiesClickable ? ' clickable' : ''}${isTarget ? ' targeted' : ''}`}
            >
              <div
                className="enemy-hpbar"
                data-enemy-id={e.id}
                style={{ left: `${leftPct}%`, top: `${barTopPct}%` }}
              >
                {intent && <div className="enemy-intent">{intent}</div>}
                <div className="enemy-name">{def.name}</div>
                {statuses.length > 0 && (
                  <div className="enemy-statuses">
                    {statuses.map((status) => (
                      <span key={status.text} className={`enemy-status enemy-status--${status.kind}`}>
                        {status.text}
                      </span>
                    ))}
                  </div>
                )}
                {hunterMark?.enemyId === e.id && hunterMark.turns > 0 && (
                  <div className="enemy-mark-tag">МЕТКА · {hunterMark.turns}</div>
                )}
                <div className="enemy-bar">
                  <div className="enemy-fill" style={{ width: `${hpPct}%` }} />
                  <span>{e.hp}/{e.hpMax}</span>
                </div>
                {odds && (
                  <div className="enemy-odds">
                    попасть <b>{odds.hit}%</b> · крит <b>{odds.crit}%</b>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Alpha-accurate hover/click over the enemy sprites (replaces the old
          per-enemy rectangle). Only front-slot enemies are targetable; the
          picker reports whatever sprite is under the cursor and we filter. */}
      <ViewportPicker
        kinds={['enemy']}
        disabled={!heroDeciding}
        onHover={(p) => setHoveredEnemy(p && slottedIds.includes(p.id) ? p.id : null)}
        onActivate={(p) => { if (p && slottedIds.includes(p.id)) onEnemyClick(p.id); }}
      />

      {controlsShown && (
        <div className="combat-right-col">
          <div className={`enemy-info-slot hud-slot-${controlsPhase}`}>
            <EnemyInfoPanel
              enemies={fightingEnemies}
              focusId={infoFocusId}
              knowledge={bestiaryKnowledge}
            />
          </div>
          <div className={`combat-controls hud-slot-${controlsPhase}`}>
          <div className="combat-log" ref={logRef}>
            {combat.log.slice(-80).map((entry, i) => (
              <div key={i} className={`log-entry log-${entry.kind}`}>
                {entry.text}
              </div>
            ))}
          </div>

          {/* Action panel — always present; on the enemy's turn the buttons
              disable (panel stays put). Active hero's portrait sits on the left;
              spell/item lists fly out to the RIGHT (see .cast-flyout). */}
          {labMode ? (
            combat.labKind === 'enemy' ? <EnemyLabPanel /> : <SpellLabPanel />
          ) : (
          <div className={`action-menu${activeIsEnemy ? ' enemy-turn' : ''}`}>
            <div className="action-head">
              <div className="action-portrait">
                {activeHero ? (
                  <Portrait
                    classId={activeHero.classId}
                    gender={activeHero.gender}
                    portraitId={activeHero.portraitId}
                    size={54}
                  />
                ) : (
                  <span className="action-portrait-enemy">⚔</span>
                )}
              </div>
              <div className="action-active">
                {activeIsEnemy ? (
                  'Ход врага…'
                ) : activeHero ? (
                  <>
                    <span className="action-turn">Ход: <b>{activeHero.name}</b></span>
                    {activeHero.manaMax > 0 && (
                      <span className="action-mana">{activeHero.mana}/{activeHero.manaMax} мана</span>
                    )}
                  </>
                ) : (
                  '…'
                )}
              </div>
            </div>
            <div className="action-buttons">
              <button className="act-btn act-attack" disabled={!showActionMenu} onClick={() => { playSfx('ui_click'); performAction('attack', targetId ?? undefined); }}>
                <span className="act-icon">{ACTION_ICON.attack}</span>
                <span>Атаковать</span>
              </button>
              {isMage ? (
                <button
                  className={`act-btn act-inspect${castFlow?.phase === 'inspect-target' ? ' open' : ''}`}
                  disabled={!showActionMenu || !canInspect}
                  title={
                    !canInspect
                      ? 'Все враги в бою уже изучены'
                      : 'Изучить врага (1 ход)'
                  }
                  onClick={() => { playSfx('ui_open'); setCastFlow({ phase: 'inspect-target' }); }}
                >
                  <span className="act-icon">{ACTION_ICON.inspect}</span>
                  <span>Изучить</span>
                </button>
              ) : isRogue ? (
                <button
                  className={`act-btn act-mark${castFlow?.phase === 'mark-target' ? ' open' : ''}`}
                  disabled={!showActionMenu || fightingEnemies.length === 0}
                  title="Метка: партия легче попадает и бьёт сильнее (2 раунда)"
                  onClick={() => { playSfx('ui_open'); setCastFlow({ phase: 'mark-target' }); }}
                >
                  <span className="act-icon">{ACTION_ICON.mark}</span>
                  <span>Метка</span>
                </button>
              ) : isCleric ? (
                <button
                  className={`act-btn act-cleanse${castFlow?.phase === 'cleanse-target' ? ' open' : ''}`}
                  disabled={!showActionMenu || !canCleanse}
                  title={
                    !canCleanse
                      ? 'Некому снимать недуг'
                      : 'Снять яд, оглушение, ужас и ослабления (1 ход, без маны)'
                  }
                  onClick={() => { playSfx('ui_open'); setCastFlow({ phase: 'cleanse-target' }); }}
                >
                  <span className="act-icon">{ACTION_ICON.cleanse}</span>
                  <span>Молитва</span>
                </button>
              ) : (
                <button className={`act-btn act-defend${castFlow?.phase === 'guard-target' ? ' open' : ''}`} disabled={!showActionMenu} onClick={() => { playSfx('ui_open'); setCastFlow({ phase: 'guard-target' }); }}>
                  <span className="act-icon">{ACTION_ICON.defend}</span>
                  <span>Защита</span>
                </button>
              )}
              <button
                className={`act-btn act-cast${castFlow?.phase === 'spell-list' || castFlow?.phase === 'pick-target' ? ' open' : ''}`}
                disabled={!showActionMenu || !canCast}
                title={
                  heroSpells.length === 0
                    ? 'У этого героя нет заклинаний'
                    : !canCast
                      ? 'Не хватает маны'
                      : 'Выбрать заклинание'
                }
                onClick={() => { playSfx('ui_open'); setCastFlow({ phase: 'spell-list' }); }}
              >
                <span className="act-icon">{ACTION_ICON.cast}</span>
                <span>Каст</span>
              </button>
              <button
                className={`act-btn act-item${castFlow?.phase === 'item-list' || castFlow?.phase === 'item-target' ? ' open' : ''}`}
                disabled={!showActionMenu || !canUseItem}
                title={canUseItem ? 'Использовать предмет' : 'Нет расходников'}
                onClick={() => { playSfx('ui_open'); setCastFlow({ phase: 'item-list' }); }}
              >
                <span className="act-icon">{ACTION_ICON.item}</span>
                <span>Предмет</span>
              </button>
            </div>
          </div>
          )}
          </div>
        </div>
      )}

      {!ended && castFlow && (
      <div className="cast-flyout">

      {castFlow?.phase === 'guard-target' && activeHero && (
        <div className="action-menu cast-menu">
          <div className="action-active">
            Прикрыть кого? <b>{activeHero.name}</b>
          </div>
          <div className="cast-target-list">
            {aliveAllies.map((c) => (
              <button
                key={c.id}
                className="cast-target-row ally"
                onClick={() => { playSfx('ui_click'); performAction('defend', undefined, c.id); setCastFlow(null); }}
              >
                <span>{c.id === activeHero.id ? `${c.name} (оборона)` : c.name}</span>
                <span className="target-hp">{c.hp}/{c.hpMax}</span>
              </button>
            ))}
          </div>
          <button type="button" className="settings-item settings-item--back" onClick={() => { playSfx('ui_click'); setCastFlow(null); }}>← Отмена</button>
        </div>
      )}

      {castFlow?.phase === 'inspect-target' && activeHero && (
        <div className="action-menu cast-menu">
          <div className="action-active">
            Изучить кого? <b>{activeHero.name}</b>
          </div>
          <div className="cast-target-list">
            {fightingEnemies.map((e) => {
              const def = ENEMIES[e.type];
              const known = isTypeFullyKnown(bestiaryKnowledge, e.type);
              return (
                <button
                  key={e.id}
                  className="cast-target-row"
                  disabled={known}
                  title={known ? 'Уже полностью изучен' : def.name}
                  onClick={() => {
                    playSfx('ui_click');
                    performAction('inspect', e.id);
                    setCastFlow(null);
                  }}
                >
                  <span>{def.name}</span>
                  <span className="target-hp">{known ? 'изучен' : `${e.hp}/${e.hpMax}`}</span>
                </button>
              );
            })}
          </div>
          <button type="button" className="settings-item settings-item--back" onClick={() => { playSfx('ui_click'); setCastFlow(null); }}>← Отмена</button>
        </div>
      )}

      {castFlow?.phase === 'mark-target' && activeHero && (
        <div className="action-menu cast-menu">
          <div className="action-active">
            Метка: кого? <b>{activeHero.name}</b>
          </div>
          <div className="cast-target-list">
            {fightingEnemies.map((e) => {
              const def = ENEMIES[e.type];
              const on = hunterMark?.enemyId === e.id;
              return (
                <button
                  key={e.id}
                  className="cast-target-row"
                  onClick={() => {
                    playSfx('ui_click');
                    performAction('mark', e.id);
                    setCastFlow(null);
                  }}
                >
                  <span>{def.name}{on ? ' · метка' : ''}</span>
                  <span className="target-hp">{e.hp}/{e.hpMax}</span>
                </button>
              );
            })}
          </div>
          <button type="button" className="settings-item settings-item--back" onClick={() => { playSfx('ui_click'); setCastFlow(null); }}>← Отмена</button>
        </div>
      )}

      {castFlow?.phase === 'cleanse-target' && activeHero && (
        <div className="action-menu cast-menu">
          <div className="action-active">
            Молитва: кого? <b>{activeHero.name}</b>
          </div>
          <div className="cast-target-list">
            {aliveAllies.map((c) => {
              const ok = heroHasCleanableAilment(c);
              return (
                <button
                  key={c.id}
                  className="cast-target-row ally"
                  disabled={!ok}
                  title={ok ? 'Снять недуги' : 'Нет недугов'}
                  onClick={() => {
                    playSfx('ui_click');
                    performAction('cleanse', undefined, c.id);
                    setCastFlow(null);
                  }}
                >
                  <span>{c.name}</span>
                  <span className="target-hp">{ok ? 'недуг' : 'чист'}</span>
                </button>
              );
            })}
          </div>
          <button type="button" className="settings-item settings-item--back" onClick={() => { playSfx('ui_click'); setCastFlow(null); }}>← Отмена</button>
        </div>
      )}

      {castFlow?.phase === 'spell-list' && activeHero && (
        <div className="action-menu cast-menu">
          <div className="action-active">
            Заклинания: <b>{activeHero.name}</b>
          </div>
          <div className="cast-spell-list">
            {heroSpells.map((sp) => {
              const spellCost = sp.manaCost + manaTax;
              const noMana = activeHero.mana < spellCost;
              return (
                <button
                  key={sp.id}
                  className={`cast-spell-row${noMana ? ' no-mana' : ''}`}
                  disabled={noMana}
                  onClick={() => {
                    playSfx('ui_click');
                    if (sp.target === 'aoe-enemies' || sp.target === 'self' || sp.target === 'all-allies') {
                      // No target pick needed — hits everyone / the caster.
                      performSpell(sp.id);
                      setCastFlow(null);
                    } else if (sp.target === 'enemy') {
                      // Cast on the currently-selected enemy (click a different
                      // enemy in the scene first to retarget).
                      if (targetId) {
                        performSpell(sp.id, undefined, targetId);
                        setCastFlow(null);
                      }
                    } else {
                      // ally / dead-ally → pick a target
                      setCastFlow({ phase: 'pick-target', spellId: sp.id });
                    }
                  }}
                  title={sp.description}
                >
                  <SpellIcon spell={sp} size={36} />
                  <span className="cast-spell-name">{sp.name}</span>
                  <span className="cast-spell-cost">{spellCost}M{manaTax > 0 ? ` (+${manaTax})` : ''}</span>
                </button>
              );
            })}
          </div>
          <button type="button" className="settings-item settings-item--back" onClick={() => { playSfx('ui_click'); setCastFlow(null); }}>
            ← Отмена
          </button>
        </div>
      )}

      {castFlow?.phase === 'item-list' && activeHero && (
        <div className="action-menu cast-menu">
          <div className="action-active">
            Предметы: <b>{activeHero.name}</b>
          </div>
          <div className="cast-spell-list">
            {consumables.map((stack) => {
              const def = ITEMS[stack.itemId];
              return (
                <button
                  key={stack.itemId}
                  className="cast-spell-row"
                  onClick={() => { playSfx('ui_click'); setCastFlow({ phase: 'item-target', itemId: stack.itemId }); }}
                  title={def.description}
                >
                  <ItemIcon item={def} size={36} />
                  <span className="cast-spell-name">{def.name}</span>
                  <span className="cast-spell-cost">×{stack.count}</span>
                </button>
              );
            })}
          </div>
          <button type="button" className="settings-item settings-item--back" onClick={() => { playSfx('ui_click'); setCastFlow(null); }}>
            ← Отмена
          </button>
        </div>
      )}

      {castFlow?.phase === 'item-target' && activeHero && (() => {
        const eff = ITEMS[castFlow.itemId]?.consumeEffect;
        const itemTargets = party.filter((c) => {
          if (c.status === 'dead') return false;
          if (!eff) return c.status === 'ok';
          if (eff.kind === 'revive') return c.status === 'unconscious';
          if (eff.kind === 'heal-hp') return c.status === 'ok' && c.hp < c.hpMax;
          if (eff.kind === 'heal-mana') return c.status === 'ok' && c.manaMax > 0 && c.mana < c.manaMax;
          return c.status === 'ok';
        });
        return (
        <div className="action-menu cast-menu">
          <div className="action-active">
            {ITEMS[castFlow.itemId]?.name ?? castFlow.itemId}: <b>цель?</b>
          </div>
          <div className="cast-target-list">
            {itemTargets.map((c) => {
              const stat = eff?.kind === 'revive'
                ? 'без сознания'
                : eff?.kind === 'heal-mana'
                  ? `${c.mana}/${c.manaMax}`
                  : `${c.hp}/${c.hpMax}`;
              return (
                <button
                  key={c.id}
                  className="cast-target-row ally"
                  onClick={() => {
                    performItem(castFlow.itemId, c.id);
                    setCastFlow(null);
                  }}
                >
                  <span>{c.name}</span>
                  <span className="target-hp">{stat}</span>
                </button>
              );
            })}
            {itemTargets.length === 0 && (
              <div className="cast-target-empty">Некого выбрать.</div>
            )}
          </div>
          <button type="button" className="settings-item settings-item--back" onClick={() => { playSfx('ui_click'); setCastFlow({ phase: 'item-list' }); }}>
            ← Назад
          </button>
        </div>
        );
      })()}

      {castFlow?.phase === 'pick-target' && activeHero && (() => {
        const sp = SPELLS[castFlow.spellId];
        const enemyTarget = sp.target === 'enemy';
        const allyTarget = sp.target === 'ally';
        const deadAllyTarget = sp.target === 'dead-ally';
        const downedAllies = party.filter((c) => c.status !== 'ok');
        return (
          <div className="action-menu cast-menu">
            <div className="action-active">
              {sp.name}: <b>цель?</b>
            </div>
            <div className="cast-target-list">
              {enemyTarget && slottedEnemies.map((e) => (
                <button
                  key={e.id}
                  className="cast-target-row enemy"
                  onClick={() => {
                    performSpell(sp.id, undefined, e.id);
                    setCastFlow(null);
                  }}
                >
                  <span>{ENEMIES[e.type].name}</span>
                  <span className="target-hp">{e.hp}/{e.hpMax}</span>
                </button>
              ))}
              {allyTarget && aliveAllies.map((c) => (
                <button
                  key={c.id}
                  className="cast-target-row ally"
                  onClick={() => {
                    performSpell(sp.id, c.id);
                    setCastFlow(null);
                  }}
                >
                  <span>{c.name}</span>
                  <span className="target-hp">{c.hp}/{c.hpMax}</span>
                </button>
              ))}
              {deadAllyTarget && downedAllies.map((c) => (
                <button
                  key={c.id}
                  className="cast-target-row ally"
                  onClick={() => {
                    performSpell(sp.id, c.id);
                    setCastFlow(null);
                  }}
                >
                  <span>{c.name}</span>
                  <span className="target-hp">{c.status === 'dead' ? 'мёртв' : 'без сознания'}</span>
                </button>
              ))}
              {deadAllyTarget && downedAllies.length === 0 && (
                <div className="cast-target-empty">Некого воскрешать.</div>
              )}
            </div>
            <button type="button" className="settings-item settings-item--back" onClick={() => { playSfx('ui_click'); setCastFlow({ phase: 'spell-list' }); }}>
              ← Назад
            </button>
          </div>
        );
      })()}

      </div>
      )}

      {ended && (
        <div className="overlay-root in">
          {ended === 'victory' ? (
            <div className="combat-end haul-modal">
              <h2>Победа</h2>
              <div className="combat-haul">
                <HaulList
                  gold={combat.loot.gold}
                  xp={combat.loot.xp}
                  items={combat.loot.items}
                />
              </div>
              <button type="button" onClick={onVictoryContinue}>
                Продолжить
              </button>
            </div>
          ) : (
            <div className="combat-end combat-end--wipe">
              <h2>Партия пала</h2>
              <p className="combat-end-blurb">
                {hasSave
                  ? 'Вы очнётесь у последнего костра. Всё, что было после привала, потеряно. Пока партия лежала, монстры снова заняли дальние залы.'
                  : 'Сохранения у костра ещё не было. Можно начать этот поход заново той же партией.'}
              </p>
              <div className="combat-end-buttons">
                {hasSave ? (
                  <button type="button" className="confirm" onClick={onWakeAtCampfire}>
                    Очнуться у костра
                  </button>
                ) : (
                  <button type="button" className="confirm" onClick={onRestartRun}>
                    Начать заново
                  </button>
                )}
                <button type="button" onClick={() => { playSfx('ui_click'); returnToMenu('wipe'); }}>
                  Главное меню
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
