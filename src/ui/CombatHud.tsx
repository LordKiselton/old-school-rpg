import { useState } from 'react';
import { useGame } from '../engine/state';
import { VfxOverlay } from './VfxOverlay';
import { CombatStartBanner } from './CombatStartBanner';
import { ITEMS, type ItemId } from '../data/items';
import { SPELLS, type SpellId } from '../data/spells';
import { ENEMIES } from '../data/enemies';
import { ItemIcon } from './ItemIcon';
import { SpellIcon } from './SpellIcon';

type CastFlow =
  | null
  | { phase: 'spell-list' }
  | { phase: 'pick-target'; spellId: SpellId }
  | { phase: 'item-list' }
  | { phase: 'item-target'; itemId: ItemId };

export function CombatHud() {
  const combat = useGame((s) => s.combat);
  const party = useGame((s) => s.party);
  const enemies = useGame((s) => s.enemies);
  const performAction = useGame((s) => s.performHeroAction);
  const performSpell = useGame((s) => s.performHeroSpell);
  const performItem = useGame((s) => s.performHeroItem);
  const inventory = useGame((s) => s.inventory);
  const endCombat = useGame((s) => s.endCombat);
  const [castFlow, setCastFlow] = useState<CastFlow>(null);

  if (!combat || !party) return null;

  const activeRef = combat.turnOrder[combat.activeIdx];
  const activeHero =
    activeRef?.kind === 'hero' ? party.find((c) => c.id === activeRef.id) : null;
  const showActionMenu = combat.awaitingHero && !!activeHero && !combat.ended;
  const enemyTurn = !combat.awaitingHero && activeRef?.kind === 'enemy' && !combat.ended;
  const ended = combat.ended;

  // Reset cast flow when it's no longer hero's turn
  if (!combat.awaitingHero && castFlow) {
    setCastFlow(null);
  }

  // Cast availability — knows any spell, has mana for at least one
  const heroSpells = activeHero?.spells.map((id) => SPELLS[id]).filter(Boolean) ?? [];
  const canCast =
    heroSpells.length > 0 && !!activeHero && heroSpells.some((sp) => activeHero.mana >= sp.manaCost);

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

  return (
    <>
      <VfxOverlay />
      <CombatStartBanner />
      <div className="combat-log">
        {combat.log.slice(-12).map((entry, i) => (
          <div key={i} className={`log-entry log-${entry.kind}`}>
            {entry.text}
          </div>
        ))}
      </div>

      {showActionMenu && activeHero && !castFlow && (
        <div className="action-menu">
          <div className="action-active">
            Ход: <b>{activeHero.name}</b>
            {activeHero.manaMax > 0 && (
              <span className="action-mana"> · мана {activeHero.mana}/{activeHero.manaMax}</span>
            )}
          </div>
          <div className="action-buttons">
            <button onClick={() => performAction('attack')}>Атаковать</button>
            <button onClick={() => performAction('defend')}>Защита</button>
            <button
              disabled={!canCast}
              title={
                heroSpells.length === 0
                  ? 'У этого героя нет заклинаний'
                  : !canCast
                    ? 'Не хватает маны'
                    : 'Выбрать заклинание'
              }
              onClick={() => setCastFlow({ phase: 'spell-list' })}
            >
              Каст
            </button>
            <button
              disabled={!canUseItem}
              title={canUseItem ? 'Использовать предмет' : 'Нет расходников'}
              onClick={() => setCastFlow({ phase: 'item-list' })}
            >
              Предмет
            </button>
          </div>
        </div>
      )}

      {castFlow?.phase === 'spell-list' && activeHero && (
        <div className="action-menu cast-menu">
          <div className="action-active">
            Заклинания: <b>{activeHero.name}</b>
          </div>
          <div className="cast-spell-list">
            {heroSpells.map((sp) => {
              const noMana = activeHero.mana < sp.manaCost;
              return (
                <button
                  key={sp.id}
                  className={`cast-spell-row${noMana ? ' no-mana' : ''}`}
                  disabled={noMana}
                  onClick={() => {
                    if (sp.target === 'aoe-enemies' || sp.target === 'self') {
                      performSpell(sp.id);
                      setCastFlow(null);
                    } else {
                      setCastFlow({ phase: 'pick-target', spellId: sp.id });
                    }
                  }}
                  title={sp.description}
                >
                  <SpellIcon spell={sp} size={28} />
                  <span className="cast-spell-name">{sp.name}</span>
                  <span className="cast-spell-cost">{sp.manaCost}M</span>
                </button>
              );
            })}
          </div>
          <button className="cast-back-btn" onClick={() => setCastFlow(null)}>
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
                  onClick={() => setCastFlow({ phase: 'item-target', itemId: stack.itemId })}
                  title={def.description}
                >
                  <ItemIcon item={def} size={28} />
                  <span className="cast-spell-name">{def.name}</span>
                  <span className="cast-spell-cost">×{stack.count}</span>
                </button>
              );
            })}
          </div>
          <button className="cast-back-btn" onClick={() => setCastFlow(null)}>
            ← Отмена
          </button>
        </div>
      )}

      {castFlow?.phase === 'item-target' && activeHero && (
        <div className="action-menu cast-menu">
          <div className="action-active">
            {ITEMS[castFlow.itemId]?.name ?? castFlow.itemId}: <b>цель?</b>
          </div>
          <div className="cast-target-list">
            {aliveAllies.map((c) => (
              <button
                key={c.id}
                className="cast-target-row ally"
                onClick={() => {
                  performItem(castFlow.itemId, c.id);
                  setCastFlow(null);
                }}
              >
                <span>{c.name}</span>
                <span className="target-hp">{c.hp}/{c.hpMax}</span>
              </button>
            ))}
          </div>
          <button className="cast-back-btn" onClick={() => setCastFlow({ phase: 'item-list' })}>
            ← Назад
          </button>
        </div>
      )}

      {castFlow?.phase === 'pick-target' && activeHero && (() => {
        const sp = SPELLS[castFlow.spellId];
        const enemyTarget = sp.target === 'enemy';
        const allyTarget = sp.target === 'ally';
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
            </div>
            <button className="cast-back-btn" onClick={() => setCastFlow({ phase: 'spell-list' })}>
              ← Назад
            </button>
          </div>
        );
      })()}

      {enemyTurn && (
        <div className="action-menu enemy-turn">
          <div className="action-active">Ход врага…</div>
        </div>
      )}

      {ended && (
        <div className="combat-end">
          <h2>{ended === 'victory' ? 'Победа' : 'Партия пала'}</h2>
          {ended === 'victory' && (
            <div className="combat-haul">
              {combat.loot.gold === 0 && combat.loot.items.length === 0 && combat.loot.xp === 0 ? (
                <div className="haul-empty">— ничего не выпало —</div>
              ) : (
                <ul className="haul-list">
                  {combat.loot.xp > 0 && (
                    <li>
                      <span className="haul-xp-mark">↑</span>
                      <span className="haul-name">Опыт</span>
                      <span className="haul-count">+{combat.loot.xp} XP</span>
                    </li>
                  )}
                  {combat.loot.gold > 0 && (
                    <li>
                      <span className="gold-icon">★</span>
                      <span className="haul-name">Золото</span>
                      <span className="haul-count">+{combat.loot.gold}</span>
                    </li>
                  )}
                  {combat.loot.items.map((stack) => {
                    const def = ITEMS[stack.itemId];
                    return (
                      <li key={stack.itemId}>
                        <ItemIcon item={def} size={24} />
                        <span className="haul-name">{def.name}</span>
                        <span className="haul-count">×{stack.count}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
              {combat.loot.promotions.length > 0 && (
                <div className="haul-promotions">
                  {combat.loot.promotions.map((p, i) => (
                    <div key={i} className="haul-promo">
                      ↑ {p.name} → уровень {p.level}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          <button onClick={endCombat}>
            {ended === 'victory' ? 'Продолжить' : 'Закрыть'}
          </button>
        </div>
      )}
    </>
  );
}
