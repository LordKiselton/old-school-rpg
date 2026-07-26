import { useEffect, useState } from 'react';
import { useGame } from '../engine/state';
import { ITEMS, categoryDamageType, RARITY_LABEL, RARITY_COLOR, ASPECT_LABEL, type ItemId, type EquipSlot } from '../data/items';
import { DTYPE_LABEL } from '../combat/damage';
import { formatDice, avgDice } from '../combat/dice';
import { CLASSES, ATTRIBUTE_LABEL, type Attribute } from '../data/classes';
import { SPELLS } from '../data/spells';
import {
  canEquip,
  effectiveStats,
  heldTwoHander,
  placeEquip,
  recomputeMaxes,
  type Equipment,
  type EffectiveStats,
} from '../party/character';
import { OverlayTabs } from './OverlayTabs';
import { HeroStrip } from './HeroStrip';
import { ItemIcon } from './ItemIcon';
import { FrameFx, type FxRect } from './FrameFx';

const EQUIP_COLORS = ['#ffd76b', '#fff0b8', '#fff', '#c0c0c0'];
const HEAL_HP_COLORS = ['#5fb56a', '#82c882', '#b8e8a0', '#fff'];
const HEAL_MANA_COLORS = ['#5a8db5', '#a8d8ff', '#6a92c8', '#fff'];
let _fxId = 1;

const TYPE_LABEL: Record<string, string> = {
  weapon: 'Оружие',
  armor: 'Броня',
  shield: 'Щит',
  accessory: 'Аксессуар',
  consumable: 'Расходник',
  misc: 'Прочее',
};

const SLOT_LABEL: Record<EquipSlot, string> = {
  rightHand: 'Правая рука',
  leftHand: 'Левая рука',
  armor: 'Броня',
  accessory: 'Аксессуар',
};

const SLOT_ORDER: EquipSlot[] = ['rightHand', 'leftHand', 'armor', 'accessory'];

const GRIP_LABEL: Record<string, string> = {
  'one-hand': 'одноручное',
  light: 'лёгкое (парное)',
  'two-hand': 'двуручное',
};

const CATEGORY_LABEL: Record<string, string> = {
  martial: 'клинковое',
  blunt: 'дробящее',
  finesse: 'лёгкое',
  staff: 'посох',
  wand: 'жезл',
  tome: 'книга',
  shield: 'щит',
};

type BagTab = 'all' | 'weapons' | 'armor' | 'accessories' | 'consumables' | 'quest';

const BAG_TABS: { id: BagTab; label: string }[] = [
  { id: 'all', label: 'Все' },
  { id: 'weapons', label: 'Оружие' },
  { id: 'armor', label: 'Броня' },
  { id: 'accessories', label: 'Аксессуары' },
  { id: 'consumables', label: 'Расходники' },
  { id: 'quest', label: 'Квестовое' },
];

/** Rough "power" of an item for sorting (best gear first). */
function itemPower(itemId: ItemId): number {
  const d = ITEMS[itemId];
  return Math.max(
    d.damage ? avgDice(d.damage) : 0,
    d.armorDefense ?? 0,
    d.spellPower ?? 0,
    d.consumeEffect?.amount ?? 0,
  );
}

/** Which bag tab an item belongs to. */
function itemTab(type: string): BagTab {
  switch (type) {
    case 'weapon': return 'weapons';
    case 'armor':
    case 'shield': return 'armor';
    case 'accessory': return 'accessories';
    case 'consumable': return 'consumables';
    default: return 'quest';
  }
}

/** Slot that currently holds `itemId` on this hero, if any. */
function slotHolding(eq: Equipment, itemId: ItemId): EquipSlot | null {
  for (const slot of SLOT_ORDER) {
    if (eq[slot] === itemId) return slot;
  }
  return null;
}

/** Derived stats we surface as deltas in the comparison tooltip. */
const COMPARE_ROWS: { key: keyof EffectiveStats; label: string }[] = [
  { key: 'avgDamage', label: 'Урон (сред.)' },
  { key: 'defense', label: 'Защита' },
  { key: 'spellPower', label: 'Сила закл.' },
  { key: 'hpMax', label: 'Макс. HP' },
  { key: 'manaMax', label: 'Макс. мана' },
];

export function Inventory() {
  const inventory = useGame((s) => s.inventory);
  const party = useGame((s) => s.party);
  const setOverlay = useGame((s) => s.setOverlay);
  const equipItem = useGame((s) => s.equipItem);
  const unequipSlot = useGame((s) => s.unequipSlot);
  const useConsumable = useGame((s) => s.useConsumable);
  const learnSpell = useGame((s) => s.learnSpell);
  const seenItems = useGame((s) => s.seenItems);
  const markItemSeen = useGame((s) => s.markItemSeen);
  const scene = useGame((s) => s.scene);

  const activeHeroIdx = useGame((s) => s.activeHeroIdx);
  const setActiveHeroIdx = useGame((s) => s.setActiveHeroIdx);

  const [hoverId, setHoverId] = useState<ItemId | null>(null);
  const [hoverSlot, setHoverSlot] = useState<EquipSlot | null>(null);
  const [mouse, setMouse] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [tab, setTab] = useState<BagTab>('all');
  const [sort, setSort] = useState<'smart' | 'new'>('smart');
  const [confirmItemId, setConfirmItemId] = useState<ItemId | null>(null);
  const [fx, setFx] = useState<{ id: number; rect: FxRect; colors: string[] }[]>([]);

  const spawnFx = (sel: string, colors: string[]) => {
    const el = document.querySelector(sel) as HTMLElement | null;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const id = _fxId++;
    setFx((f) => [...f, { id, rect: { left: r.left, top: r.top, width: r.width, height: r.height }, colors }]);
    setTimeout(() => setFx((f) => f.filter((x) => x.id !== id)), 1450);
  };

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

  useEffect(() => {
    setHoverId(null);
    setHoverSlot(null);
  }, [activeHeroIdx]);

  if (!party) return null;
  const inCombat = scene === 'combat';
  const activeHero = party[activeHeroIdx] ?? party[0];
  const stats = effectiveStats(activeHero);
  const twoHander = heldTwoHander(activeHero.equipment);

  // ── Equip / unequip actions ────────────────────────────────────────────
  const onBagClick = (itemId: ItemId) => {
    if (inCombat) return;
    const def = ITEMS[itemId];
    if (canEquip(activeHero, itemId)) {
      // Find where it will land, equip, then burst particles from that slot.
      const slot = slotHolding(placeEquip(activeHero.equipment, itemId).equipment, itemId);
      if (equipItem(activeHero.id, itemId)) {
        setHoverId(null);
        if (slot) spawnFx(`.equip-slot[data-slot="${slot}"]`, EQUIP_COLORS);
      }
    } else if (def.consumeEffect || def.teachesSpell) {
      setConfirmItemId(itemId);
    }
  };

  const onConfirmUse = (heroId: string) => {
    if (!confirmItemId) return;
    const def = ITEMS[confirmItemId];
    if (def.teachesSpell) {
      const r = learnSpell(confirmItemId, heroId);
      if (r.ok) spawnFx(`.hero-strip [data-hero-id="${heroId}"]`, HEAL_MANA_COLORS);
    } else if (useConsumable(confirmItemId, heroId) && def.consumeEffect) {
      const colors = def.consumeEffect.kind === 'heal-mana' ? HEAL_MANA_COLORS : HEAL_HP_COLORS;
      spawnFx(`.hero-strip [data-hero-id="${heroId}"]`, colors);
    }
    setConfirmItemId(null);
  };
  const onSlotClick = (slot: EquipSlot) => {
    if (inCombat) return;
    if (activeHero.equipment[slot]) {
      unequipSlot(activeHero.id, slot);
      setHoverSlot(null);
    }
  };

  // ── Tooltip data ───────────────────────────────────────────────────────
  // hoverId = item in the bag; hoverSlot = an equipped slot.
  const tipItemId: ItemId | null =
    hoverId ?? (hoverSlot ? activeHero.equipment[hoverSlot] ?? null : null);
  const tipDef = tipItemId ? ITEMS[tipItemId] : null;
  // Is the hovered item already worn by the active hero?
  const tipWornSlot = tipItemId ? slotHolding(activeHero.equipment, tipItemId) : null;

  // Comparison: simulate equipping a BAG item → compute deltas + displaced.
  let deltas: { label: string; delta: number }[] = [];
  let displacedItems: ItemId[] = [];
  let equipBlockedReason: string | null = null;
  if (tipDef && hoverId && !tipWornSlot) {
    if (!tipDef.slot) {
      // not equippable (consumable/misc) — no comparison
    } else if (!canEquip(activeHero, tipDef.id)) {
      equipBlockedReason = 'Класс не может это использовать';
    } else {
      const { equipment, displaced } = placeEquip(activeHero.equipment, tipDef.id);
      displacedItems = displaced;
      const sim = effectiveStats(recomputeMaxes({ ...activeHero, equipment }));
      deltas = COMPARE_ROWS.map((r) => ({
        label: r.label,
        delta: (sim[r.key] as number) - (stats[r.key] as number),
      })).filter((d) => d.delta !== 0);
    }
  }

  // Clamp tooltip near cursor inside the viewport.
  const TIP_W = 300;
  const TIP_H = 460;
  const tipLeft = Math.min(mouse.x + 18, window.innerWidth - TIP_W - 12);
  const tipTop = Math.min(Math.max(mouse.y - 10, 12), window.innerHeight - TIP_H - 12);

  return (
    <div className="overlay-root" onClick={() => setOverlay(null)}>
      <div
        className="overlay-panel inventory-v3"
        onClick={(e) => e.stopPropagation()}
        onMouseMove={(e) => setMouse({ x: e.clientX, y: e.clientY })}
      >
        <OverlayTabs active="inventory" />

        <HeroStrip />

        <div className="inventory-v3-body">
          {/* Left: paper-doll equipment + compact stat strip */}
          <div className="equip-column">
            <div className="overlay-section-title">{activeHero.name} — снаряжение</div>
            <div className="equip-doll">
              {SLOT_ORDER.map((slot) => {
                const itemId = activeHero.equipment[slot];
                const def = itemId ? ITEMS[itemId] : null;
                const blockedByTwoHander = slot === 'leftHand' && !def && !!twoHander;
                return (
                  <button
                    key={slot}
                    data-slot={slot}
                    className={`equip-slot${def ? ' filled' : ' empty'}${blockedByTwoHander ? ' blocked' : ''}`}
                    onClick={() => onSlotClick(slot)}
                    onContextMenu={(e) => { e.preventDefault(); onSlotClick(slot); }}
                    onMouseEnter={() => def && setHoverSlot(slot)}
                    onMouseLeave={() => setHoverSlot(null)}
                    disabled={!def || inCombat}
                    title={
                      def ? (inCombat ? 'В бою — нельзя' : 'Клик: снять')
                      : blockedByTwoHander ? `Занято: ${ITEMS[twoHander!].name}`
                      : 'Пусто'
                    }
                  >
                    <span className="equip-slot-label">{SLOT_LABEL[slot]}</span>
                    {def ? (
                      <span className="equip-slot-content">
                        <ItemIcon item={def} size={50} />
                        <span
                          className="equip-slot-name"
                          style={{ color: RARITY_COLOR[def.rarity ?? 'common'] }}
                        >
                          {def.name}
                          {def.grip === 'two-hand' && <span className="equip-slot-tag"> ⛨2</span>}
                        </span>
                      </span>
                    ) : blockedByTwoHander ? (
                      <span className="equip-slot-empty blocked-note">⛓ двуручное</span>
                    ) : (
                      <span className="equip-slot-empty">—</span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Compact, formula-free current stats */}
            <div className="stat-strip">
              <div className="stat-chip"><span>Урон</span><b>{formatDice(stats.meleeDamage)}</b></div>
              <div className="stat-chip"><span>Защита</span><b>{stats.defense}</b></div>
              {stats.spellPower > 0 && (
                <div className="stat-chip"><span>Сила закл.</span><b>+{stats.spellPower}</b></div>
              )}
              <div className="stat-chip"><span>HP</span><b>{activeHero.hp}/{activeHero.hpMax}</b></div>
              {activeHero.manaMax > 0 && (
                <div className="stat-chip"><span>Мана</span><b>{activeHero.mana}/{activeHero.manaMax}</b></div>
              )}
              {stats.dualWield && <div className="stat-chip dual">⚔⚔ парные атаки</div>}
            </div>
          </div>

          {/* Right: big bag list */}
          <div className="bag-column">
            <div className="overlay-section-title bag-head">
              <span>Рюкзак</span>
            </div>
            <div className="bag-tabs">
              {BAG_TABS.map((t) => {
                const count = t.id === 'all'
                  ? inventory.length
                  : inventory.filter((s) => itemTab(ITEMS[s.itemId].type) === t.id).length;
                return (
                  <button
                    key={t.id}
                    className={`bag-tab${tab === t.id ? ' on' : ''}`}
                    onClick={() => setTab(t.id)}
                  >
                    {t.label}{count > 0 && <span className="bag-tab-count"> {count}</span>}
                  </button>
                );
              })}
            </div>
            <div className="bag-sort">
              <span className="bag-sort-label">Сортировка:</span>
              <button className={`bag-sort-btn${sort === 'smart' ? ' on' : ''}`} onClick={() => setSort('smart')}>Умная</button>
              <button className={`bag-sort-btn${sort === 'new' ? ' on' : ''}`} onClick={() => setSort('new')}>Новое сверху</button>
            </div>
            {(() => {
              const shown = inventory
                .filter((s) => tab === 'all' || itemTab(ITEMS[s.itemId].type) === tab)
                .slice()
                .sort((a, b) => {
                  const aNew = seenItems.has(a.itemId) ? 1 : 0;
                  const bNew = seenItems.has(b.itemId) ? 1 : 0;
                  if (sort === 'new') {
                    if (aNew !== bNew) return aNew - bNew; // unseen first
                    return ITEMS[a.itemId].name.localeCompare(ITEMS[b.itemId].name);
                  }
                  // smart: equippable-on-active → new → power → name
                  const aEq = ITEMS[a.itemId].slot && canEquip(activeHero, a.itemId) ? 0 : 1;
                  const bEq = ITEMS[b.itemId].slot && canEquip(activeHero, b.itemId) ? 0 : 1;
                  if (aEq !== bEq) return aEq - bEq;
                  if (aNew !== bNew) return aNew - bNew;
                  const dp = itemPower(b.itemId) - itemPower(a.itemId);
                  if (dp !== 0) return dp;
                  return ITEMS[a.itemId].name.localeCompare(ITEMS[b.itemId].name);
                });
              return shown.length === 0 ? (
                <div className="inventory-empty">
                  {inventory.length === 0 ? 'Рюкзак пуст. Найди что-нибудь в данже.' : 'В этой категории пусто.'}
                </div>
              ) : (
              <ul className="bag-grid" onMouseLeave={() => setHoverId(null)}>
                {shown.map((stack) => {
                  const def = ITEMS[stack.itemId];
                  const equippable = !!def.slot;
                  const ok = equippable && canEquip(activeHero, stack.itemId);
                  const isNew = !seenItems.has(stack.itemId);
                  return (
                    <li
                      key={stack.itemId}
                      className={`bag-item${hoverId === stack.itemId ? ' on' : ''}${equippable && !ok ? ' invalid' : ''}${isNew ? ' is-new' : ''}`}
                      onClick={() => onBagClick(stack.itemId)}
                      onContextMenu={(e) => { e.preventDefault(); onBagClick(stack.itemId); }}
                      onMouseEnter={() => { setHoverId(stack.itemId); markItemSeen(stack.itemId); }}
                    >
                      <ItemIcon item={def} size={48} />
                      <span
                        className="bag-item-name"
                        style={{ color: RARITY_COLOR[def.rarity ?? 'common'] }}
                      >
                        {def.name}
                      </span>
                      <span className="bag-item-meta">
                        {TYPE_LABEL[def.type] ?? def.type}
                      </span>
                      {isNew && <span className="bag-new-tag">НОВОЕ</span>}
                      <span className="bag-item-count">×{stack.count}</span>
                    </li>
                  );
                })}
              </ul>
              );
            })()}
            <div className="bag-hint">
              {inCombat
                ? 'В бою — только просмотр.'
                : 'Клик: надеть / выпить (расходник) · клик по слоту — снять'}
            </div>
          </div>
        </div>

        {/* Floating Diablo-style tooltip */}
        {tipDef && (
          <div className="item-tooltip" style={{ left: tipLeft, top: tipTop }}>
            <div className="tt-head">
              <ItemIcon item={tipDef} size={136} />
              <div>
                <div
                  className="tt-name"
                  style={{ color: RARITY_COLOR[tipDef.rarity ?? 'common'] }}
                >
                  {tipDef.name}
                </div>
                <div className="tt-type">
                  {RARITY_LABEL[tipDef.rarity ?? 'common']}
                  {' · '}
                  {TYPE_LABEL[tipDef.type] ?? tipDef.type}
                </div>
              </div>
            </div>

            <ul className="tt-stats">
              {tipDef.damage && (
                <li><span>Урон оружия</span><span className="v">{formatDice(tipDef.damage)}</span></li>
              )}
              {tipDef.damage && (tipDef.damageType ?? categoryDamageType(tipDef.category)) && (
                <li><span>Тип урона</span><span>{DTYPE_LABEL[(tipDef.damageType ?? categoryDamageType(tipDef.category))!]}</span></li>
              )}
              {tipDef.armorDefense != null && (
                <li><span>Защита</span><span className="v">+{tipDef.armorDefense}</span></li>
              )}
              {tipDef.spellPower != null && (
                <li><span>Сила заклинаний</span><span className="v">+{tipDef.spellPower}</span></li>
              )}
              {tipDef.onHitRider && (
                <li>
                  <span>При ударе</span>
                  <span className="v">
                    {tipDef.onHitRider.status === 'poison' ? 'яд' : 'оглушение'}
                    {' '}
                    {Math.round(tipDef.onHitRider.chance * 100)}%
                    {tipDef.onHitRider.status === 'poison' && tipDef.onHitRider.power != null
                      ? ` (${tipDef.onHitRider.power}/ход ×${tipDef.onHitRider.turns})`
                      : ` (${tipDef.onHitRider.turns} ход)`}
                  </span>
                </li>
              )}
              {tipDef.aspect && (
                <li>
                  <span>Аспект</span>
                  <span className="v">{ASPECT_LABEL[tipDef.aspect].name}</span>
                </li>
              )}
              {tipDef.grip && (
                <li><span>Хват</span><span>{GRIP_LABEL[tipDef.grip] ?? tipDef.grip}</span></li>
              )}
              {tipDef.category && (
                <li><span>Тип</span><span>{CATEGORY_LABEL[tipDef.category] ?? tipDef.category}</span></li>
              )}
              {tipDef.attrBonus && (Object.keys(tipDef.attrBonus) as Attribute[]).map((a) => (
                <li key={a}><span>{ATTRIBUTE_LABEL[a]}</span><span className="v">+{tipDef.attrBonus![a]}</span></li>
              ))}
              {tipDef.consumeEffect?.kind === 'heal-hp' && (
                <li><span>Лечит</span><span className="v">+{tipDef.consumeEffect.amount} HP</span></li>
              )}
              {tipDef.consumeEffect?.kind === 'heal-mana' && (
                <li><span>Мана</span><span className="v">+{tipDef.consumeEffect.amount}</span></li>
              )}
              {tipDef.resists && (Object.entries(tipDef.resists) as [import('../combat/damage').DamageType, number][]).map(([k, v]) => (
                <li key={k}><span>Сопр. {DTYPE_LABEL[k]}</span><span className={v >= 0 ? 'v' : 'down'}>{v > 0 ? '+' : ''}{v}%</span></li>
              ))}
              {tipDef.classes && (
                <li><span>Класс</span><span>{tipDef.classes.map((c) => CLASSES[c].name).join(', ')}</span></li>
              )}
            </ul>

            {tipDef.description && <p className="tt-desc">{tipDef.description}</p>}

            {/* Worn marker */}
            {tipWornSlot && (
              <div className="tt-worn">● Надето: {SLOT_LABEL[tipWornSlot]}</div>
            )}

            {/* Comparison vs current gear */}
            {equipBlockedReason && (
              <div className="tt-blocked">✗ {equipBlockedReason}</div>
            )}
            {deltas.length > 0 && (
              <div className="tt-compare">
                <div className="tt-compare-title">Если надеть:</div>
                <ul className="tt-deltas">
                  {deltas.map((d) => (
                    <li key={d.label}>
                      <span>{d.label}</span>
                      <span className={d.delta > 0 ? 'up' : 'down'}>
                        {d.delta > 0 ? `+${d.delta}` : d.delta}
                      </span>
                    </li>
                  ))}
                </ul>
                {displacedItems.length > 0 && (
                  <div className="tt-replaces">
                    Заменит: {displacedItems.map((id) => ITEMS[id].name).join(', ')}
                  </div>
                )}
              </div>
            )}
            {hoverId && tipDef.slot && !tipWornSlot && !equipBlockedReason && deltas.length === 0 && (
              <div className="tt-compare-title">Без изменения статов</div>
            )}
          </div>
        )}
      </div>

      {/* Use-consumable confirmation: pick the hero to use it on. */}
      {confirmItemId && (() => {
        const def = ITEMS[confirmItemId];
        const eff = def.consumeEffect;
        const scroll = def.teachesSpell;
        const effText = scroll
          ? 'изучить · кому?'
          : eff?.kind === 'heal-mana'
            ? `+${eff.amount} маны · кому?`
            : eff ? `+${eff.amount} HP · кому?` : 'кому?';
        // Scrolls: only eligible casters who don't already know the spell.
        const candidates = party.filter((c) => {
          if (c.status === 'dead') return false;
          if (scroll) {
            const sp = SPELLS[scroll];
            return sp.classes.includes(c.classId) && !c.spells.includes(scroll);
          }
          return true;
        });
        return (
          <div className="overlay-root inv-confirm-root" onClick={() => setConfirmItemId(null)}>
            <div className="inv-confirm" onClick={(e) => e.stopPropagation()}>
              <div className="inv-confirm-head">
                <ItemIcon item={def} size={48} />
                <div>
                  <div className="tt-name">{def.name}</div>
                  <div className="tt-type">{effText}</div>
                </div>
              </div>
              <div className="cast-target-list">
                {candidates.map((c) => (
                  <button key={c.id} className="cast-target-row ally" onClick={() => onConfirmUse(c.id)}>
                    <span>{c.name}</span>
                    <span className="target-hp">
                      {scroll ? CLASSES[c.classId].name : eff?.kind === 'heal-mana' ? `${c.mana}/${c.manaMax}` : `${c.hp}/${c.hpMax}`}
                    </span>
                  </button>
                ))}
                {candidates.length === 0 && (
                  <div className="cast-target-empty">
                    {scroll ? 'Некому изучать этот свиток.' : 'Некого выбрать.'}
                  </div>
                )}
              </div>
              <button type="button" className="settings-item settings-item--back" onClick={() => setConfirmItemId(null)}>← Отмена</button>
            </div>
          </div>
        );
      })()}

      {fx.map((f) => (
        <FrameFx key={f.id} rect={f.rect} colors={f.colors} />
      ))}
    </div>
  );
}
