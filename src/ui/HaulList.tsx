/** Shared haul rows — victory screen, chest loot, journal rewards. */
import { ITEMS, RARITY_COLOR, type InventoryStack, type ItemId } from '../data/items';
import { ItemIcon, XpIcon } from './ItemIcon';
import { useItemHoverTip } from './useItemHoverTip';
import { ItemTooltip } from './ItemTooltip';

export function HaulList({
  gold = 0,
  xp = 0,
  items = [],
  emptyText = '— ничего не выпало —',
}: {
  gold?: number;
  xp?: number;
  items?: InventoryStack[];
  emptyText?: string;
}) {
  const tip = useItemHoverTip();
  const empty = gold <= 0 && xp <= 0 && items.length === 0;

  return (
    <div className="haul-list-wrap" onMouseMove={tip.onMouseMove}>
      {empty ? (
        <div className="haul-empty">{emptyText}</div>
      ) : (
        <ul className="haul-list" onMouseLeave={() => tip.setHoverId(null)}>
          {xp > 0 && (
            <li>
              <XpIcon size={44} />
              <span className="haul-name">Опыт</span>
              <span className="haul-count">+{xp} XP</span>
            </li>
          )}
          {gold > 0 && (
            <li {...tip.tipHandlers('gold' as ItemId)}>
              <ItemIcon item={ITEMS.gold} size={44} />
              <span className="haul-name">Золото</span>
              <span className="haul-count">+{gold}</span>
            </li>
          )}
          {items.map((stack) => {
            const def = ITEMS[stack.itemId];
            return (
              <li key={stack.itemId} {...tip.tipHandlers(stack.itemId)}>
                <ItemIcon item={def} size={44} />
                <span
                  className="haul-name"
                  style={{ color: RARITY_COLOR[def.rarity ?? 'common'] }}
                >
                  {def.name}
                </span>
                <span className="haul-count">×{stack.count}</span>
              </li>
            );
          })}
        </ul>
      )}
      {tip.hoverId && ITEMS[tip.hoverId] && (
        <ItemTooltip item={ITEMS[tip.hoverId]} mouse={tip.mouse} />
      )}
    </div>
  );
}
