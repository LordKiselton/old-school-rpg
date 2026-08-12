/**
 * Bayun's wandering stock — refreshed on every campfire rest.
 * Prices use economy.ts (markup / buy-rate); stock is rolled from weighted pools.
 */
import type { SpellId } from './spells';
import { SPELLS } from './spells';
import type { ItemId } from './items';
import { ITEMS } from './items';
import { partyBuyPrice } from './economy';

export interface ShopOffer {
  itemId: ItemId;
  /** Units left in this restock window. */
  stock: number;
}

type Weighted = { itemId: ItemId; weight: number; minStock?: number; maxStock?: number };

const SCROLL_T1: ItemId[] = [
  'scroll-fireball',
  'scroll-frost-shard',
  'scroll-smite',
  'scroll-bless',
  'scroll-venom-bolt',
  'scroll-holy-bolt',
];

const SCROLL_T2: ItemId[] = [
  'scroll-lightning',
  'scroll-ice-nova',
  'scroll-cure-wounds',
  'scroll-shield-of-faith',
  'scroll-arcane-blast',
  'scroll-prayer-of-healing',
];

const SCROLL_T3: ItemId[] = [
  'scroll-chain-lightning',
  'scroll-meteor',
  'scroll-greater-heal',
  'scroll-sanctuary',
  'scroll-disintegrate',
  'scroll-resurrection',
];

const FINE_WEAPONS: ItemId[] = [
  'iron-flail',
  'crystal-wand',
  'shadow-dagger',
  'sun-mace',
  'steel-sword',
  'kris-knife',
  'runed-staff',
  'temple-mace',
];

const FINE_ARMOR: ItemId[] = [
  'brigandine',
  'silk-vestments',
  'studded-leather',
  'blessed-chain',
  'chainmail',
  'iron-shield',
];

const ACCESSORIES: ItemId[] = [
  'ring-of-might',
  'amulet-of-focus',
  'cloak-of-evasion',
  'amulet-of-vigor',
  'circlet-of-intellect',
  'pendant-of-faith',
];

const JACKPOT_ITEMS: ItemId[] = [
  'void-staff',
  'dawnbreaker',
  'serpent-fang',
  'bloodletter',
  'archmage-staff',
  'plate-armor',
  'scroll-resurrection',
  'scroll-disintegrate',
  'scroll-meteor',
];

function pickWeighted(pool: Weighted[]): Weighted {
  const total = pool.reduce((s, e) => s + e.weight, 0);
  let r = Math.random() * total;
  for (const e of pool) {
    r -= e.weight;
    if (r <= 0) return e;
  }
  return pool[pool.length - 1];
}

function pickScroll(pool: ItemId[]): ItemId {
  return pool[Math.floor(Math.random() * pool.length)];
}

function scrollEntry(pool: ItemId[], weight: number): Weighted {
  return { itemId: pickScroll(pool), weight };
}

function buildBayunPool(flags: Set<string>): Weighted[] {
  const pool: Weighted[] = [
    { itemId: 'potion-health', weight: 14, minStock: 2, maxStock: 4 },
    { itemId: 'potion-mana', weight: 12, minStock: 2, maxStock: 4 },
    { itemId: 'rations', weight: 10, minStock: 3, maxStock: 5 },
    { itemId: 'silver-key', weight: 6, minStock: 1, maxStock: 2 },
    { itemId: 'potion-health-greater', weight: 5, minStock: 1, maxStock: 2 },
    { itemId: 'potion-mana-greater', weight: 4, minStock: 1, maxStock: 2 },
    scrollEntry(SCROLL_T1, 8),
  ];

  if (flags.has('met-bayun')) {
    pool.push(
      { itemId: pickScroll(FINE_WEAPONS), weight: 5, minStock: 1, maxStock: 1 },
      { itemId: pickScroll(FINE_ARMOR), weight: 5, minStock: 1, maxStock: 1 },
      scrollEntry(SCROLL_T2, 6),
    );
  }

  if (flags.has('minotaur-slain') || flags.has('cat-gave-key')) {
    pool.push(
      { itemId: 'elixir-revive', weight: 3, minStock: 1, maxStock: 1 },
      { itemId: pickScroll(ACCESSORIES), weight: 4, minStock: 1, maxStock: 1 },
      scrollEntry(SCROLL_T2, 5),
    );
  }

  if (flags.has('crimson-slain')) {
    pool.push(
      scrollEntry(SCROLL_T3, 4),
      { itemId: 'archmage-staff', weight: 2, minStock: 1, maxStock: 1 },
      { itemId: 'plate-armor', weight: 2, minStock: 1, maxStock: 1 },
    );
  }

  return pool;
}

function pickJackpot(flags: Set<string>): ItemId {
  if (flags.has('crimson-slain')) return pickScroll(JACKPOT_ITEMS);
  if (flags.has('minotaur-slain') || flags.has('cat-gave-key')) {
    return pickScroll([
      'bone-crusher',
      'dawnbreaker',
      'serpent-fang',
      'bloodletter',
      'scroll-chain-lightning',
      'scroll-greater-heal',
      'scroll-sanctuary',
    ]);
  }
  return pickScroll([
    'iron-flail',
    'crystal-wand',
    'sun-mace',
    'shadow-dagger',
    'ring-of-might',
    'amulet-of-focus',
  ]);
}

function stockFor(entry: Weighted): number {
  const min = entry.minStock ?? 1;
  const max = entry.maxStock ?? min;
  return min + Math.floor(Math.random() * (max - min + 1));
}

/** Roll 10–15 unique-ish offers for Bayun's next restock. */
export function rollBayunShop(flags: Set<string>): ShopOffer[] {
  const pool = buildBayunPool(flags);
  const slotCount = 10 + Math.floor(Math.random() * 6);
  const offers: ShopOffer[] = [];
  const usedSingles = new Set<ItemId>();

  for (let i = 0; i < slotCount; i++) {
    let pick = pickWeighted(pool);
    let guard = 0;
    while (guard++ < 24) {
      const def = ITEMS[pick.itemId];
      if (!def) break;
      if (def.stackable || !usedSingles.has(pick.itemId)) break;
      pick = pickWeighted(pool);
    }
    const def = ITEMS[pick.itemId];
    if (!def) continue;
    if (!def.stackable) usedSingles.add(pick.itemId);
    offers.push({ itemId: pick.itemId, stock: stockFor(pick) });
  }

  // One chase slot every restock: gives gold a clear "save vs spend now" decision.
  offers.push({ itemId: pickJackpot(flags), stock: 1 });

  return offers;
}

export function shopBuyPrice(itemId: ItemId): number {
  return partyBuyPrice(ITEMS[itemId]);
}

/** Human label for shop UI. */
export function shopItemLabel(itemId: ItemId): string {
  return ITEMS[itemId]?.name ?? itemId;
}

/** Scroll tier for loot weighting (re-export for props). */
export function scrollTier(spellId: SpellId): number {
  return SPELLS[spellId].tier;
}
