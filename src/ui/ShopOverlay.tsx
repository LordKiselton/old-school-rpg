/**
 * Bayun trade — three columns (backpack | deal staging | counter), BG-style deal.
 */
import { useEffect, useMemo, useState } from 'react';
import { useGame } from '../engine/state';
import { playSfx, playUiHoverSfx } from '../engine/audio';
import {
  ITEMS,
  goldCount,
  RARITY_COLOR,
  type ItemId,
  type InventoryStack,
} from '../data/items';
import { partyBuyPrice, partySellPrice, canSellToVendor } from '../data/economy';
import { NPCS } from '../data/npcs';
import { usePresence, OVERLAY_EXIT_MS } from './usePresence';
import { ItemIcon } from './ItemIcon';
import { ItemTooltip } from './ItemTooltip';
import type { Character } from '../party/character';

type StagedMap = Partial<Record<ItemId, number>>;

function stagedEntries(map: StagedMap): InventoryStack[] {
  return Object.entries(map)
    .filter(([, c]) => (c ?? 0) > 0)
    .map(([itemId, count]) => ({ itemId: itemId as ItemId, count: count ?? 0 }));
}

function sumStagedGold(
  map: StagedMap,
  priceFn: (def: typeof ITEMS[ItemId]) => number,
): number {
  let total = 0;
  for (const [id, count] of Object.entries(map)) {
    const c = count ?? 0;
    if (c <= 0) continue;
    const def = ITEMS[id as ItemId];
    if (!def) continue;
    total += priceFn(def) * c;
  }
  return total;
}

function equippedCounts(party: Character[] | null): Map<ItemId, number> {
  const m = new Map<ItemId, number>();
  if (!party) return m;
  for (const hero of party) {
    for (const id of Object.values(hero.equipment)) {
      if (id) m.set(id, (m.get(id) ?? 0) + 1);
    }
  }
  return m;
}

function GoldAmount({ value, size = 22 }: { value: number; size?: number }) {
  const [shown, setShown] = useState(value);

  useEffect(() => {
    if (shown === value) return;
    const dir = value > shown ? 1 : -1;
    const tick = () => {
      setShown((prev) => {
        if (prev === value) return prev;
        const delta = Math.max(1, Math.ceil(Math.abs(value - prev) / 10));
        const next = prev + dir * delta;
        if ((dir > 0 && next >= value) || (dir < 0 && next <= value)) return value;
        return next;
      });
    };
    const id = window.setInterval(tick, 28);
    return () => window.clearInterval(id);
  }, [shown, value]);

  return (
    <span className="shop-gold-amount">
      <ItemIcon item={ITEMS.gold} size={size} />
      <span>{shown}</span>
    </span>
  );
}

type ShopListId = 'bag' | 'sell' | 'buy' | 'vendor';

function shopHoverKey(listId: ShopListId, itemId: ItemId): string {
  return `${listId}:${itemId}`;
}

function itemIdFromHoverKey(key: string | null): ItemId | null {
  if (!key) return null;
  const i = key.indexOf(':');
  return i >= 0 ? (key.slice(i + 1) as ItemId) : null;
}

function ShopItemList({
  listId,
  stacks,
  emptyText,
  onItemClick,
  hoverKey,
  onHover,
  onHoverEnd,
  pricePerUnit,
  priceMode,
  priceKind,
}: {
  listId: ShopListId;
  stacks: InventoryStack[];
  emptyText: string;
  onItemClick: (itemId: ItemId) => boolean;
  hoverKey: string | null;
  onHover: (key: string) => void;
  onHoverEnd: () => void;
  pricePerUnit?: (itemId: ItemId) => number;
  priceMode?: 'unit' | 'stack';
  priceKind?: 'buy' | 'sell';
}) {
  const rowKey = (itemId: ItemId) => shopHoverKey(listId, itemId);

  return (
    <div className="shop-list-scroll">
      {stacks.length === 0 ? (
        <div className="shop-col-empty">{emptyText}</div>
      ) : (
        <ul className="bag-grid shop-bag-grid" onMouseLeave={onHoverEnd}>
          {stacks.map((stack) => {
            const def = ITEMS[stack.itemId];
            const unit = pricePerUnit?.(stack.itemId) ?? 0;
            const shownPrice = priceMode === 'stack' ? unit * stack.count : unit;
            const key = rowKey(stack.itemId);
            return (
              <li
                key={key}
                className={`bag-item shop-bag-item${hoverKey === key ? ' on' : ''}`}
                onClick={() => {
                  const ok = onItemClick(stack.itemId);
                  if (!ok) playSfx('shop_error');
                }}
                onMouseEnter={() => {
                  onHover(key);
                  playUiHoverSfx(`shop:${listId}:${stack.itemId}`);
                }}
              >
            <ItemIcon item={def} size={48} />
            <span
              className="bag-item-name"
              style={{ color: RARITY_COLOR[def.rarity ?? 'common'] }}
            >
              {def.name}
            </span>
            {pricePerUnit && (
              <span className={`shop-item-price${priceKind === 'sell' ? ' sell' : ''}`}>
                <GoldAmount value={shownPrice} size={20} />
              </span>
            )}
            <span className="bag-item-count">×{stack.count}</span>
          </li>
        );
      })}
        </ul>
      )}
    </div>
  );
}

export function ShopOverlay() {
  const liveVendor = useGame((s) => s.shopVendorId);
  const { shown: vendorId, phase } = usePresence(liveVendor, OVERLAY_EXIT_MS);
  const inventory = useGame((s) => s.inventory);
  const party = useGame((s) => s.party);
  const bayunShop = useGame((s) => s.bayunShop);
  const commitShopDeal = useGame((s) => s.commitShopDeal);
  const closeShop = useGame((s) => s.closeShop);

  const [stagedSell, setStagedSell] = useState<StagedMap>({});
  const [stagedBuy, setStagedBuy] = useState<StagedMap>({});
  const [hoverKey, setHoverKey] = useState<string | null>(null);
  const [mouse, setMouse] = useState({ x: 0, y: 0 });
  const [confirmClose, setConfirmClose] = useState(false);

  useEffect(() => {
    if (!vendorId) return;
    setStagedSell({});
    setStagedBuy({});
    setHoverKey(null);
    setConfirmClose(false);
  }, [vendorId]);

  const worn = useMemo(() => equippedCounts(party), [party]);

  const sellableStacks = useMemo(() => {
    const out: InventoryStack[] = [];
    for (const st of inventory) {
      if (st.count <= 0 || !canSellToVendor(st.itemId)) continue;
      const wornCount = worn.get(st.itemId) ?? 0;
      const staged = stagedSell[st.itemId] ?? 0;
      const left = st.count - wornCount - staged;
      if (left > 0) out.push({ itemId: st.itemId, count: left });
    }
    return out;
  }, [inventory, worn, stagedSell]);

  const stagedSellStacks = useMemo(() => stagedEntries(stagedSell), [stagedSell]);
  const stagedBuyStacks = useMemo(() => stagedEntries(stagedBuy), [stagedBuy]);

  const vendorStockById = useMemo(() => {
    const m = new Map<ItemId, number>();
    for (const offer of bayunShop) {
      m.set(offer.itemId, (m.get(offer.itemId) ?? 0) + offer.stock);
    }
    return m;
  }, [bayunShop]);

  const vendorStacks = useMemo(() => {
    const out: InventoryStack[] = [];
    for (const [itemId, stock] of vendorStockById) {
      const staged = stagedBuy[itemId] ?? 0;
      const left = stock - staged;
      if (left > 0) out.push({ itemId, count: left });
    }
    out.sort((a, b) => ITEMS[a.itemId].name.localeCompare(ITEMS[b.itemId].name));
    return out;
  }, [vendorStockById, stagedBuy]);

  const sellTotal = sumStagedGold(stagedSell, partySellPrice);
  const buyTotal = sumStagedGold(stagedBuy, partyBuyPrice);
  const netCost = buyTotal - sellTotal;
  const gold = goldCount(inventory);
  const hasStaged = stagedSellStacks.length > 0 || stagedBuyStacks.length > 0;

  const canDeal = useMemo(() => {
    if (!hasStaged) return false;
    if (gold < netCost) return false;
    for (const [itemId, count] of Object.entries(stagedSell)) {
      const c = count ?? 0;
      if (c <= 0) continue;
      const st = inventory.find((s) => s.itemId === itemId as ItemId);
      const wornCount = worn.get(itemId as ItemId) ?? 0;
      const have = (st?.count ?? 0) - wornCount;
      if (have < c) return false;
    }
    for (const [itemId, count] of Object.entries(stagedBuy)) {
      const c = count ?? 0;
      if (c <= 0) continue;
      if ((vendorStockById.get(itemId as ItemId) ?? 0) < c) return false;
    }
    return true;
  }, [hasStaged, gold, netCost, stagedSell, stagedBuy, inventory, worn, vendorStockById]);

  const requestClose = () => {
    if (hasStaged) {
      setConfirmClose(true);
      return;
    }
    playSfx('shop_close');
    closeShop();
  };

  useEffect(() => {
    if (!vendorId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmClose) setConfirmClose(false);
        else requestClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [vendorId, confirmClose, hasStaged]);

  if (!vendorId) return null;

  const vendorName = NPCS.bayun.name;
  const tipItemId = itemIdFromHoverKey(hoverKey);
  const tipDef = tipItemId ? ITEMS[tipItemId] : null;

  const stageSellOne = (itemId: ItemId) => {
    const st = inventory.find((s) => s.itemId === itemId);
    const wornCount = worn.get(itemId) ?? 0;
    const have = (st?.count ?? 0) - wornCount;
    const staged = stagedSell[itemId] ?? 0;
    if (staged >= have) return false;
    setStagedSell((m) => ({ ...m, [itemId]: staged + 1 }));
    playSfx('shop_stage');
    return true;
  };

  const unstageSellOne = (itemId: ItemId) => {
    const staged = stagedSell[itemId] ?? 0;
    if (staged <= 0) return false;
    setStagedSell((m) => {
      const next = { ...m, [itemId]: staged - 1 };
      const left = next[itemId] ?? 0;
      if (left <= 0) delete next[itemId];
      return next;
    });
    playSfx('shop_unstage');
    return true;
  };

  const stageBuyOne = (itemId: ItemId) => {
    const staged = stagedBuy[itemId] ?? 0;
    if (staged >= (vendorStockById.get(itemId) ?? 0)) return false;
    setStagedBuy((m) => ({ ...m, [itemId]: staged + 1 }));
    playSfx('shop_stage');
    return true;
  };

  const unstageBuyOne = (itemId: ItemId) => {
    const staged = stagedBuy[itemId] ?? 0;
    if (staged <= 0) return false;
    setStagedBuy((m) => {
      const next = { ...m, [itemId]: staged - 1 };
      const left = next[itemId] ?? 0;
      if (left <= 0) delete next[itemId];
      return next;
    });
    playSfx('shop_unstage');
    return true;
  };

  const onDeal = () => {
    if (!canDeal) {
      playSfx('shop_error');
      return;
    }
    const r = commitShopDeal(stagedSell, stagedBuy);
    if (r.ok) {
      playSfx('shop_deal');
      setStagedSell({});
      setStagedBuy({});
    } else {
      playSfx('shop_error');
    }
  };

  return (
    <div
      className={`overlay-root ${phase}`}
      onClick={() => requestClose()}
    >
      <div
        className="overlay-panel shop-panel inventory-v3"
        onClick={(e) => e.stopPropagation()}
        onMouseMove={(e) => setMouse({ x: e.clientX, y: e.clientY })}
      >
        <div className="overlay-header shop-header">
          <div className="overlay-section-title">{vendorName} — лавка</div>
          <GoldAmount value={gold} size={28} />
        </div>

        <div className="shop-body shop-body--three">
          <div className="shop-col shop-col--bag">
            <div className="overlay-section-title shop-col-title">Рюкзак</div>
            <ShopItemList
              listId="bag"
              stacks={sellableStacks}
              emptyText="Нечего продать."
              onItemClick={stageSellOne}
              hoverKey={hoverKey}
              onHover={setHoverKey}
              onHoverEnd={() => setHoverKey(null)}
              pricePerUnit={(id) => partySellPrice(ITEMS[id])}
              priceKind="sell"
            />
          </div>

          <div className="shop-col shop-col--deal">
            <div className="overlay-section-title shop-col-title">Обмен</div>
            <div className="shop-deal-sections">
              <div className="shop-deal-section">
                <div className="shop-deal-label">Продаём</div>
                <ShopItemList
                  listId="sell"
                  stacks={stagedSellStacks}
                  emptyText="Пусто."
                  onItemClick={unstageSellOne}
                  hoverKey={hoverKey}
                  onHover={setHoverKey}
                  onHoverEnd={() => setHoverKey(null)}
                  pricePerUnit={(id) => partySellPrice(ITEMS[id])}
                  priceMode="stack"
                  priceKind="sell"
                />
              </div>
              <div className="shop-deal-section">
                <div className="shop-deal-label">Купим</div>
                <ShopItemList
                  listId="buy"
                  stacks={stagedBuyStacks}
                  emptyText="Пусто."
                  onItemClick={unstageBuyOne}
                  hoverKey={hoverKey}
                  onHover={setHoverKey}
                  onHoverEnd={() => setHoverKey(null)}
                  pricePerUnit={(id) => partyBuyPrice(ITEMS[id])}
                  priceMode="stack"
                  priceKind="buy"
                />
              </div>
            </div>
          </div>

          <div className="shop-col shop-col--vendor">
            <div className="overlay-section-title shop-col-title">Прилавок</div>
            <ShopItemList
              listId="vendor"
              stacks={vendorStacks}
              emptyText="Пусто."
              onItemClick={stageBuyOne}
              hoverKey={hoverKey}
              onHover={setHoverKey}
              onHoverEnd={() => setHoverKey(null)}
              pricePerUnit={(id) => partyBuyPrice(ITEMS[id])}
              priceKind="buy"
            />
          </div>
        </div>

        <div className="shop-footer">
          <div className="shop-footer-actions">
            <button
              type="button"
              className="shop-action-btn"
              disabled={!canDeal}
              onClick={() => {
                onDeal();
              }}
            >
              Сделка
            </button>
            <button type="button" className="shop-action-btn shop-action-btn--secondary" onClick={() => requestClose()}>
              Завершить
            </button>
          </div>
          <div
            className={`shop-net${
              hasStaged && netCost < 0 ? ' gain' : hasStaged && netCost > 0 ? ' loss' : ''
            }`}
          >
            Итого:
            {hasStaged ? (
              netCost > 0 ? (
                <> −<GoldAmount value={netCost} size={20} /></>
              ) : netCost < 0 ? (
                <> +<GoldAmount value={-netCost} size={20} /></>
              ) : (
                <span className="shop-net-even"> обмен</span>
              )
            ) : (
              <span className="shop-net-even"> —</span>
            )}
          </div>
        </div>

        {tipDef && <ItemTooltip item={tipDef} mouse={mouse} />}
      </div>

      {confirmClose && (
        <div className="overlay-root inv-confirm-root" onClick={() => setConfirmClose(false)}>
          <div className="inv-confirm shop-confirm" onClick={(e) => e.stopPropagation()}>
            <div className="overlay-section-title">Несовершённый обмен</div>
            <p className="shop-confirm-text">
              Обмен не завершен. Закрыть лавку без сделки?
            </p>
            <div className="shop-confirm-actions">
              <button
                type="button"
                className="door-btn"
                onClick={() => {
                  playSfx('shop_close');
                  setConfirmClose(false);
                  setStagedSell({});
                  setStagedBuy({});
                  closeShop();
                }}
              >
                Закрыть без сделки
              </button>
              <button
                type="button"
                className="settings-item settings-item--back"
                onClick={() => {
                  playSfx('ui_click');
                  setConfirmClose(false);
                }}
              >
                ← Продолжить торговлю
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
