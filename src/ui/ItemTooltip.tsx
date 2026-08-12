/**
 * Shared Diablo-style item tooltip — inventory, victory haul, journal rewards.
 * Portaled to document.body so `position: fixed` tracks the cursor even when
 * an ancestor has CSS transform (e.g. centered combat-end modal).
 */
import { createPortal } from 'react-dom';
import type { ItemDef, ItemId, EquipSlot } from '../data/items';
import {
  ITEMS,
  categoryDamageType,
  RARITY_LABEL,
  RARITY_COLOR,
  ASPECT_LABEL,
} from '../data/items';
import { DTYPE_LABEL, type DamageType } from '../combat/damage';
import { formatDice } from '../combat/dice';
import { CLASSES, ATTRIBUTE_LABEL, type Attribute } from '../data/classes';
import { ItemIcon } from './ItemIcon';

export const ITEM_TYPE_LABEL: Record<string, string> = {
  weapon: 'Оружие',
  armor: 'Броня',
  shield: 'Щит',
  accessory: 'Аксессуар',
  consumable: 'Расходник',
  misc: 'Прочее',
};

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

export const SLOT_LABEL: Record<EquipSlot, string> = {
  rightHand: 'Правая рука',
  leftHand: 'Левая рука',
  armor: 'Броня',
  accessory: 'Аксессуар',
};

export function clampItemTipPos(mouse: { x: number; y: number }): { left: number; top: number } {
  const TIP_W = 300;
  const TIP_H = 460;
  return {
    left: Math.min(mouse.x + 18, window.innerWidth - TIP_W - 12),
    top: Math.min(Math.max(mouse.y - 10, 12), window.innerHeight - TIP_H - 12),
  };
}

export interface ItemTooltipCompare {
  wornSlot?: EquipSlot | null;
  blockedReason?: string | null;
  deltas?: { label: string; delta: number }[];
  displacedItems?: ItemId[];
  /** Show "no stat change" when equippable but deltas empty. */
  showNoStatChange?: boolean;
}

export function ItemTooltip({
  item,
  mouse,
  compare,
}: {
  item: ItemDef;
  mouse: { x: number; y: number };
  compare?: ItemTooltipCompare;
}) {
  const { left, top } = clampItemTipPos(mouse);
  const wornSlot = compare?.wornSlot ?? null;
  const blocked = compare?.blockedReason ?? null;
  const deltas = compare?.deltas ?? [];
  const displaced = compare?.displacedItems ?? [];

  return createPortal(
    <div className="item-tooltip" style={{ left, top }}>
      <div className="tt-head">
        <ItemIcon item={item} size={136} />
        <div>
          <div
            className="tt-name"
            style={{ color: RARITY_COLOR[item.rarity ?? 'common'] }}
          >
            {item.name}
          </div>
          <div className="tt-type">
            {RARITY_LABEL[item.rarity ?? 'common']}
            {' · '}
            {ITEM_TYPE_LABEL[item.type] ?? item.type}
          </div>
        </div>
      </div>

      <ul className="tt-stats">
        {item.damage && (
          <li><span>Урон оружия</span><span className="v">{formatDice(item.damage)}</span></li>
        )}
        {item.damage && (item.damageType ?? categoryDamageType(item.category)) && (
          <li>
            <span>Тип урона</span>
            <span>{DTYPE_LABEL[(item.damageType ?? categoryDamageType(item.category))!]}</span>
          </li>
        )}
        {item.armorDefense != null && (
          <li><span>Защита</span><span className="v">+{item.armorDefense}</span></li>
        )}
        {item.spellPower != null && (
          <li><span>Сила заклинаний</span><span className="v">+{item.spellPower}</span></li>
        )}
        {item.onHitRider && (
          <li>
            <span>При ударе</span>
            <span className="v">
              {item.onHitRider.status === 'poison' ? 'яд' : 'оглушение'}
              {' '}
              {Math.round(item.onHitRider.chance * 100)}%
              {item.onHitRider.status === 'poison' && item.onHitRider.power != null
                ? ` (${item.onHitRider.power}/ход ×${item.onHitRider.turns})`
                : ` (${item.onHitRider.turns} ход)`}
            </span>
          </li>
        )}
        {item.aspect && (
          <li>
            <span>Аспект</span>
            <span className="v">{ASPECT_LABEL[item.aspect].name}</span>
          </li>
        )}
        {item.grip && (
          <li><span>Хват</span><span>{GRIP_LABEL[item.grip] ?? item.grip}</span></li>
        )}
        {item.category && (
          <li><span>Тип</span><span>{CATEGORY_LABEL[item.category] ?? item.category}</span></li>
        )}
        {item.attrBonus && (Object.keys(item.attrBonus) as Attribute[]).map((a) => (
          <li key={a}><span>{ATTRIBUTE_LABEL[a]}</span><span className="v">+{item.attrBonus![a]}</span></li>
        ))}
        {item.consumeEffect?.kind === 'heal-hp' && (
          <li><span>Лечит</span><span className="v">+{item.consumeEffect.amount} HP</span></li>
        )}
        {item.consumeEffect?.kind === 'heal-mana' && (
          <li><span>Мана</span><span className="v">+{item.consumeEffect.amount}</span></li>
        )}
        {item.consumeEffect?.kind === 'revive' && (
          <li><span>Воскрешение</span><span className="v">+{item.consumeEffect.amount} HP</span></li>
        )}
        {item.resists && (Object.entries(item.resists) as [DamageType, number][]).map(([k, v]) => (
          <li key={k}>
            <span>Сопр. {DTYPE_LABEL[k]}</span>
            <span className={v >= 0 ? 'v' : 'down'}>{v > 0 ? '+' : ''}{v}%</span>
          </li>
        ))}
        {item.classes && (
          <li><span>Класс</span><span>{item.classes.map((c) => CLASSES[c].name).join(', ')}</span></li>
        )}
      </ul>

      {item.description && <p className="tt-desc">{item.description}</p>}

      {wornSlot && (
        <div className="tt-worn">● Надето: {SLOT_LABEL[wornSlot]}</div>
      )}
      {blocked && (
        <div className="tt-blocked">✗ {blocked}</div>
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
          {displaced.length > 0 && (
            <div className="tt-replaces">
              Заменит: {displaced.map((id) => ITEMS[id].name).join(', ')}
            </div>
          )}
        </div>
      )}
      {compare?.showNoStatChange && (
        <div className="tt-compare-title">Без изменения статов</div>
      )}
    </div>,
    document.body,
  );
}
