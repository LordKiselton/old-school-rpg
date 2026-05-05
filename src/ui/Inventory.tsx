import { useEffect, useState } from 'react';
import { useGame } from '../engine/state';
import { ITEMS, type ItemId, type EquipSlot } from '../data/items';
import { CLASSES } from '../data/classes';
import {
  baseAttack,
  baseDefense,
  canEquip,
  effectiveStats,
  type Character,
} from '../party/character';
import { OverlayTabs } from './OverlayTabs';
import { ItemIcon } from './ItemIcon';

const TYPE_LABEL: Record<string, string> = {
  weapon: 'Оружие',
  armor: 'Броня',
  shield: 'Щит',
  accessory: 'Аксессуар',
  consumable: 'Расходник',
  misc: 'Прочее',
};

const SLOT_LABEL: Record<EquipSlot, string> = {
  weapon: 'Оружие',
  armor: 'Броня',
  shield: 'Щит',
  accessory: 'Аксессуар',
};

const SLOT_ORDER: EquipSlot[] = ['weapon', 'armor', 'shield', 'accessory'];

const SPEED_LABEL: Record<string, string> = {
  fast: 'быстрая',
  medium: 'средняя',
  slow: 'медленная',
};

function StatRow({
  label,
  base,
  effective,
  preview,
}: {
  label: string;
  base: number;
  effective: number;
  preview?: number | null;
}) {
  const bonus = effective - base;
  const previewDelta = preview != null ? preview - effective : 0;
  return (
    <li>
      <span>{label}</span>
      <span className="stat-line">
        <span className="stat-base">{base}</span>
        {bonus !== 0 && (
          <span className={bonus > 0 ? 'stat-bonus' : 'stat-malus'}>
            {bonus > 0 ? `+${bonus}` : bonus}
          </span>
        )}
        <span className="val">= {effective}</span>
        {preview != null && previewDelta !== 0 && (
          <span className={previewDelta > 0 ? 'stat-preview-up' : 'stat-preview-down'}>
            → {preview} ({previewDelta > 0 ? `+${previewDelta}` : previewDelta})
          </span>
        )}
      </span>
    </li>
  );
}

export function Inventory() {
  const inventory = useGame((s) => s.inventory);
  const gold = useGame((s) => s.gold);
  const party = useGame((s) => s.party);
  const setOverlay = useGame((s) => s.setOverlay);
  const equipItem = useGame((s) => s.equipItem);
  const unequipSlot = useGame((s) => s.unequipSlot);
  const scene = useGame((s) => s.scene);

  const activeHeroIdx = useGame((s) => s.activeHeroIdx);
  const setActiveHeroIdx = useGame((s) => s.setActiveHeroIdx);
  // Click locks the selection (drives detail panel + "Надеть на" buttons).
  // Hover only feeds the stats-preview deltas — never changes the locked
  // selection, so user can hover other items without losing context.
  const [selectedId, setSelectedId] = useState<ItemId | null>(null);
  const [hoverId, setHoverId] = useState<ItemId | null>(null);

  // Number keys 1..4 to switch hero
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key >= '1' && e.key <= '4') {
        const idx = parseInt(e.key, 10) - 1;
        if (party && idx < party.length) {
          setActiveHeroIdx(idx);
          e.preventDefault();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [party]);

  // Switching heroes should drop the prior selection — otherwise an item
  // tied to the previous hero (e.g. their equipped weapon) lingers in the
  // detail panel where its actions don't make sense for the new hero.
  // Bag clicks survive because falling back to inventory[0] is harmless.
  useEffect(() => {
    setSelectedId(null);
    setHoverId(null);
  }, [activeHeroIdx]);

  if (!party) return null;
  const inCombat = scene === 'combat';
  const activeHero = party[activeHeroIdx] ?? party[0];
  const stats = effectiveStats(activeHero);

  // Detail panel uses CLICK-locked selection — and the item can come from
  // EITHER the bag OR an equipped slot. Resolve def directly from id
  // (items registry), not from inventory array.
  const fallbackId: ItemId | null = inventory.length > 0
    ? inventory[0].itemId
    : (() => {
        for (const slot of SLOT_ORDER) {
          const id = activeHero.equipment[slot];
          if (id) return id;
        }
        return null;
      })();
  const resolvedSelectedId: ItemId | null = selectedId ?? fallbackId;
  const selectedDef = resolvedSelectedId ? ITEMS[resolvedSelectedId] : null;

  // Stat preview prioritises the hovered item, falls back to selected so
  // the user sees deltas even without moving the mouse.
  const previewSourceId = hoverId ?? resolvedSelectedId;
  const previewDef = previewSourceId ? ITEMS[previewSourceId] : null;
  const previewEquippedOnActive =
    !!previewDef &&
    !!previewDef.slot &&
    activeHero.equipment[previewDef.slot] === previewDef.id;

  let preview: { attack: number | null; defense: number | null } = { attack: null, defense: null };
  if (previewDef && previewDef.slot) {
    if (previewEquippedOnActive) {
      // Simulate UNEQUIPPING — show what stats would drop to.
      const nextEquip = { ...activeHero.equipment };
      delete nextEquip[previewDef.slot];
      const simulated: Character = { ...activeHero, equipment: nextEquip };
      const simStats = effectiveStats(simulated);
      preview = { attack: simStats.attack, defense: simStats.defense };
    } else if (canEquip(activeHero, previewDef.id)) {
      // Simulate EQUIPPING.
      const simulated: Character = {
        ...activeHero,
        equipment: { ...activeHero.equipment, [previewDef.slot]: previewDef.id },
      };
      const simStats = effectiveStats(simulated);
      preview = { attack: simStats.attack, defense: simStats.defense };
    }
  }

  // Is the currently-selected item equipped on the active hero?
  const selectedEquippedOnActive =
    !!selectedDef &&
    !!selectedDef.slot &&
    activeHero.equipment[selectedDef.slot] === selectedDef.id;

  return (
    <div className="overlay-root" onClick={() => setOverlay(null)}>
      <div className="overlay-panel inventory-v2" onClick={(e) => e.stopPropagation()}>
        <OverlayTabs active="inventory" />

        {/* Hero strip — text-only */}
        <div className="hero-strip slim">
          {party.map((c, i) => {
            const eq = c.equipment;
            const equippedCount = SLOT_ORDER.filter((s) => eq[s]).length;
            return (
              <button
                key={c.id}
                className={`hero-tab status-${c.status}${i === activeHeroIdx ? ' on' : ''}`}
                onClick={() => setActiveHeroIdx(i)}
              >
                <span className="hero-tab-name">{c.name}</span>
                <span className="hero-tab-class">
                  {CLASSES[c.classId].name} · {equippedCount}/4 надето
                </span>
              </button>
            );
          })}
        </div>

        <div className="inventory-v2-body">
          {/* Left: equipment slots — click selects (loads detail panel),
              never auto-unequips. Use the «Снять» button in the detail
              panel to remove. */}
          <div className="equip-panel">
            <div className="overlay-section-title">{activeHero.name} — снаряжение</div>
            {SLOT_ORDER.map((slot) => {
              const itemId = activeHero.equipment[slot];
              const def = itemId ? ITEMS[itemId] : null;
              const isHighlighted = def && resolvedSelectedId === def.id;
              return (
                <button
                  key={slot}
                  className={`equip-slot${def ? ' filled' : ' empty'}${isHighlighted ? ' on' : ''}`}
                  onClick={() => def && setSelectedId(def.id)}
                  onMouseEnter={() => def && setHoverId(def.id)}
                  onMouseLeave={() => setHoverId(null)}
                  title={def ? 'Клик: показать в описании' : 'Пусто'}
                  disabled={!def}
                >
                  <span className="equip-slot-label">{SLOT_LABEL[slot]}</span>
                  {def ? (
                    <span className="equip-slot-content">
                      <ItemIcon item={def} size={24} />
                      <span className="equip-slot-name">{def.name}</span>
                    </span>
                  ) : (
                    <span className="equip-slot-empty">— пусто —</span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Middle: stats */}
          <div className="stats-panel">
            <div className="overlay-section-title">Статы</div>
            <ul className="effective-stats">
              <StatRow label="Атака" base={baseAttack(activeHero)} effective={stats.attack} preview={preview.attack} />
              <StatRow label="Защита" base={baseDefense(activeHero)} effective={stats.defense} preview={preview.defense} />
              <li>
                <span>HP</span>
                <span className="stat-line"><span className="val">{activeHero.hp}/{activeHero.hpMax}</span></span>
              </li>
              {activeHero.manaMax > 0 && (
                <li>
                  <span>Мана</span>
                  <span className="stat-line"><span className="val">{activeHero.mana}/{activeHero.manaMax}</span></span>
                </li>
              )}
              <li>
                <span>DEX (инициатива)</span>
                <span className="stat-line"><span className="val">{activeHero.attributes.dex}</span></span>
              </li>
            </ul>
          </div>

          {/* Right: detail panel — no section title; the icon-row + name carry it. */}
          <div className="inventory-detail">
            {selectedDef ? (
              <>
                <div className="detail-icon-row">
                  <ItemIcon item={selectedDef} size={56} />
                  <div>
                    <div className="detail-name">{selectedDef.name}</div>
                    <div className="detail-type">{TYPE_LABEL[selectedDef.type] ?? selectedDef.type}</div>
                  </div>
                </div>
                <ul className="detail-stats">
                  {selectedDef.weaponAttack != null && (
                    <li><span>Атака</span><span className="val">+{selectedDef.weaponAttack}</span></li>
                  )}
                  {selectedDef.weaponSpeed && (
                    <li><span>Скорость</span><span>{SPEED_LABEL[selectedDef.weaponSpeed]}</span></li>
                  )}
                  {selectedDef.armorDefense != null && (
                    <li><span>Защита</span><span className="val">+{selectedDef.armorDefense}</span></li>
                  )}
                  {selectedDef.consumeEffect?.kind === 'heal-hp' && (
                    <li><span>Лечит</span><span className="val">+{selectedDef.consumeEffect.amount} HP</span></li>
                  )}
                  {selectedDef.consumeEffect?.kind === 'heal-mana' && (
                    <li><span>Восстанавливает</span><span className="val">+{selectedDef.consumeEffect.amount} маны</span></li>
                  )}
                  {selectedDef.classes && (
                    <li>
                      <span>Кому</span>
                      <span>{selectedDef.classes.map((cid) => CLASSES[cid].name).join(', ')}</span>
                    </li>
                  )}
                  {selectedDef.weight != null && (
                    <li><span>Вес</span><span>{selectedDef.weight}</span></li>
                  )}
                </ul>
                <p className="detail-desc">{selectedDef.description}</p>
                {selectedDef.slot && (
                  <div className="detail-equip-row">
                    {selectedEquippedOnActive ? (
                      <>
                        <div className="overlay-section-title">Надето на {activeHero.name}</div>
                        <div className="equip-targets single">
                          <button
                            className="equip-target unequip"
                            disabled={inCombat}
                            onClick={() => unequipSlot(activeHero.id, selectedDef.slot!)}
                            title={inCombat ? 'В бою — нельзя' : 'Снять и вернуть в рюкзак'}
                          >
                            <span className="eq-target-name">Снять</span>
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="overlay-section-title">Надеть на</div>
                        <div className="equip-targets">
                          {party.map((c) => {
                            const ok = canEquip(c, selectedDef.id);
                            const alreadyHas =
                              c.equipment[selectedDef.slot!] === selectedDef.id;
                            const sim = ok ? effectiveStats({
                              ...c,
                              equipment: { ...c.equipment, [selectedDef.slot!]: selectedDef.id },
                            }) : null;
                            const cur = effectiveStats(c);
                            const delta =
                              selectedDef.slot === 'weapon' && sim
                                ? sim.attack - cur.attack
                                : sim
                                  ? sim.defense - cur.defense
                                  : 0;
                            return (
                              <button
                                key={c.id}
                                className={`equip-target${ok ? '' : ' invalid'}${alreadyHas ? ' has' : ''}`}
                                disabled={!ok || inCombat || alreadyHas}
                                onClick={() => {
                                  if (equipItem(c.id, selectedDef.id)) {
                                    setActiveHeroIdx(party.indexOf(c));
                                  }
                                }}
                                title={
                                  !ok ? 'Класс не подходит'
                                  : alreadyHas ? 'Уже надето'
                                  : inCombat ? 'В бою — нельзя'
                                  : 'Надеть'
                                }
                              >
                                <span className="eq-target-name">{c.name}</span>
                                {alreadyHas ? (
                                  <span className="eq-delta-has">●</span>
                                ) : ok ? (
                                  <span className={delta >= 0 ? 'eq-delta-pos' : 'eq-delta-neg'}>
                                    {delta > 0 ? `+${delta}` : delta}
                                  </span>
                                ) : (
                                  <span className="eq-delta-x">✗</span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </>
                    )}
                  </div>
                )}
                {!selectedDef.slot && (
                  <div className="detail-actions">
                    <button disabled title={inCombat ? 'В бою — только просмотр' : 'Использование — Phase F'}>
                      {inCombat ? 'В бою — просмотр' : 'Использовать'}
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="inventory-empty">Нет предмета для отображения.</div>
            )}
          </div>
        </div>

        {/* Bag */}
        <div className="bag-panel">
          <div className="overlay-section-title">Рюкзак</div>
          {inventory.length === 0 ? (
            <div className="inventory-empty">Рюкзак пуст. Найди что-нибудь в данже.</div>
          ) : (
            <ul className="bag-list">
              {inventory.map((stack) => {
                const def = ITEMS[stack.itemId];
                const isSelected = resolvedSelectedId === stack.itemId;
                return (
                  <li
                    key={stack.itemId}
                    className={`inventory-row${isSelected ? ' on' : ''}`}
                    onClick={() => setSelectedId(stack.itemId)}
                    onMouseEnter={() => setHoverId(stack.itemId)}
                    onMouseLeave={() => setHoverId(null)}
                  >
                    {isSelected && <span className="inventory-marker">►</span>}
                    <ItemIcon item={def} size={32} />
                    <span className="inventory-name">{def.name}</span>
                    {stack.count > 1 && <span className="inventory-count">×{stack.count}</span>}
                  </li>
                );
              })}
            </ul>
          )}
          <div className="inventory-gold">
            <span className="gold-icon">★</span>
            <span>{gold} золота</span>
          </div>
        </div>
      </div>
    </div>
  );
}
