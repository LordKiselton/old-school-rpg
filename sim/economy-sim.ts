/**
 * Inventory + vendor economy helpers for headless balance runs.
 * Mirrors loot categories, Bayun sell/buy, and campfire restock.
 */
import type { Character } from '../src/party/character';
import { ENEMIES, rollEnemyLoot, type EnemyType } from '../src/data/enemies';
import { rollChestLoot } from '../src/data/props';
import {
  ITEMS,
  type ItemId,
  type InventoryStack,
} from '../src/data/items';
import { partyBuyPrice, partySellPrice, canSellToVendor } from '../src/data/economy';
import { rollBayunShop, type ShopOffer } from '../src/data/shop';
import { SPELLS } from '../src/data/spells';
import type { ChestSite } from './route';

export const CURIO_IDS: readonly ItemId[] = [
  'curio-antique-coin',
  'curio-carved-idol',
  'curio-silver-chalice',
  'curio-emerald-cluster',
  'curio-rune-tablet',
];

export interface FarmEconomy {
  goldLoot: number;
  goldVendor: number;
  goldShopSpend: number;
  rations: number;
  potHp: number;
  potHpGreater: number;
  potMana: number;
  potManaGreater: number;
  curios: number;
  scrollsLooted: number;
  scrollsSold: number;
  curiosSold: number;
}

export function emptyFarm(): FarmEconomy {
  return {
    goldLoot: 0,
    goldVendor: 0,
    goldShopSpend: 0,
    rations: 0,
    potHp: 0,
    potHpGreater: 0,
    potMana: 0,
    potManaGreater: 0,
    curios: 0,
    scrollsLooted: 0,
    scrollsSold: 0,
    curiosSold: 0,
  };
}

export function cloneFarm(f: FarmEconomy): FarmEconomy {
  return { ...f };
}

export function mergeInv(inv: InventoryStack[], stacks: InventoryStack[]): InventoryStack[] {
  const out = inv.map((s) => ({ ...s }));
  for (const stack of stacks) {
    const idx = out.findIndex((s) => s.itemId === stack.itemId);
    if (idx >= 0) out[idx] = { ...out[idx], count: out[idx].count + stack.count };
    else out.push({ ...stack });
  }
  return out.filter((s) => s.count > 0);
}

export function goldInInv(inv: InventoryStack[]): number {
  return inv.find((s) => s.itemId === 'gold')?.count ?? 0;
}

export function addGold(inv: InventoryStack[], amount: number): InventoryStack[] {
  if (amount === 0) return inv;
  const idx = inv.findIndex((s) => s.itemId === 'gold');
  const have = idx >= 0 ? inv[idx].count : 0;
  const newCount = have + amount;
  if (newCount <= 0) {
    return inv.filter((s) => s.itemId !== 'gold');
  }
  if (idx >= 0) {
    return inv.map((s, i) => (i === idx ? { ...s, count: newCount } : s));
  }
  return mergeInv(inv, [{ itemId: 'gold', count: newCount }]);
}

export function pullHpHeal(bag: SimConsumables): number | null {
  const small = ITEMS['potion-health'].consumeEffect?.amount ?? 15;
  const big = ITEMS['potion-health-greater'].consumeEffect?.amount ?? 30;
  if (bag.potionsHp > 0) {
    bag.potionsHp--;
    return small;
  }
  if (bag.potionsHpGreater > 0) {
    bag.potionsHpGreater--;
    return big;
  }
  return null;
}

export function pullManaHeal(bag: SimConsumables): number | null {
  const small = ITEMS['potion-mana'].consumeEffect?.amount ?? 10;
  const big = ITEMS['potion-mana-greater'].consumeEffect?.amount ?? 20;
  if (bag.potionsMana > 0) {
    bag.potionsMana--;
    return small;
  }
  if (bag.potionsManaGreater > 0) {
    bag.potionsManaGreater--;
    return big;
  }
  return null;
}

export function learnSpellsFromInv(party: Character[], inv: InventoryStack[]): InventoryStack[] {
  let next = [...inv];
  for (const st of next) {
    const spellId = ITEMS[st.itemId]?.teachesSpell;
    if (!spellId) continue;
    const spell = spellId;
    const need = SPELLS[spell].school === 'mage' ? 'arcana' : 'divine';
    for (let k = 0; k < st.count; k++) {
      const caster = party.find(
        (c) => c.status !== 'dead' && c.skills.includes(need) && !c.spells.includes(spell),
      );
      if (!caster) break;
      caster.spells = [...caster.spells, spell];
      next = consumeOne(next, st.itemId);
    }
  }
  return next;
}

export function consumeOne(inv: InventoryStack[], itemId: ItemId): InventoryStack[] {
  const idx = inv.findIndex((s) => s.itemId === itemId && s.count > 0);
  if (idx < 0) return inv;
  const next = inv.map((s, i) =>
    i === idx ? { ...s, count: s.count - 1 } : s,
  );
  return next.filter((s) => s.count > 0);
}

export function recordFarmStacks(farm: FarmEconomy, stacks: InventoryStack[]) {
  for (const { itemId, count } of stacks) {
    if (itemId === 'rations') farm.rations += count;
    else if (itemId === 'potion-health') farm.potHp += count;
    else if (itemId === 'potion-health-greater') farm.potHpGreater += count;
    else if (itemId === 'potion-mana') farm.potMana += count;
    else if (itemId === 'potion-mana-greater') farm.potManaGreater += count;
    else if (CURIO_IDS.includes(itemId as ItemId)) farm.curios += count;
    else if (ITEMS[itemId]?.teachesSpell) farm.scrollsLooted += count;
  }
}

export interface SimConsumables {
  rations: number;
  potionsHp: number;
  potionsHpGreater: number;
  potionsMana: number;
  potionsManaGreater: number;
}

export function emptyBag(): SimConsumables {
  return {
    rations: 0,
    potionsHp: 0,
    potionsHpGreater: 0,
    potionsMana: 0,
    potionsManaGreater: 0,
  };
}

export function cloneBag(b: SimConsumables): SimConsumables {
  return { ...b };
}

/** Pull consumable counts from inventory into the fight AI bag. */
export function syncBagFromInv(inv: InventoryStack[], bag: SimConsumables) {
  bag.rations = inv.find((s) => s.itemId === 'rations')?.count ?? 0;
  bag.potionsHp = inv.find((s) => s.itemId === 'potion-health')?.count ?? 0;
  bag.potionsHpGreater = inv.find((s) => s.itemId === 'potion-health-greater')?.count ?? 0;
  bag.potionsMana = inv.find((s) => s.itemId === 'potion-mana')?.count ?? 0;
  bag.potionsManaGreater = inv.find((s) => s.itemId === 'potion-mana-greater')?.count ?? 0;
}

/** Write bag counts back to inventory stacks (replace consumable slots). */
export function syncInvFromBag(inv: InventoryStack[], bag: SimConsumables): InventoryStack[] {
  const rest = inv.filter(
    (s) =>
      s.itemId !== 'rations'
      && s.itemId !== 'potion-health'
      && s.itemId !== 'potion-health-greater'
      && s.itemId !== 'potion-mana'
      && s.itemId !== 'potion-mana-greater',
  );
  const stacks: InventoryStack[] = [];
  if (bag.rations > 0) stacks.push({ itemId: 'rations', count: bag.rations });
  if (bag.potionsHp > 0) stacks.push({ itemId: 'potion-health', count: bag.potionsHp });
  if (bag.potionsHpGreater > 0) stacks.push({ itemId: 'potion-health-greater', count: bag.potionsHpGreater });
  if (bag.potionsMana > 0) stacks.push({ itemId: 'potion-mana', count: bag.potionsMana });
  if (bag.potionsManaGreater > 0) stacks.push({ itemId: 'potion-mana-greater', count: bag.potionsManaGreater });
  return mergeInv(rest, stacks);
}

export function stacksFromEnemyLoot(types: EnemyType[]): {
  stacks: InventoryStack[];
  gold: number;
  xp: number;
} {
  const stacks: InventoryStack[] = [];
  let gold = 0;
  let xp = 0;
  for (const t of types) {
    const def = ENEMIES[t];
    xp += def.xpReward;
    const [g0, g1] = def.goldDrop;
    gold += g0 + Math.floor(Math.random() * (g1 - g0 + 1));
    for (const it of rollEnemyLoot(def)) {
      stacks.push({ itemId: it.itemId, count: it.count });
    }
  }
  return { stacks, gold, xp };
}

export function stacksFromChest(site: ChestSite): {
  stacks: InventoryStack[];
  gold: number;
} {
  const loot = rollChestLoot(site.tier);
  const stacks = loot.items.map((i) => ({ itemId: i.itemId, count: i.count }));
  const gold = Array.isArray(loot.gold) ? loot.gold[0] : 0;
  return { stacks, gold };
}

function spellKnownByParty(party: Character[], spellId: string): boolean {
  return party.some((c) => c.spells.includes(spellId as never));
}

/** Sell curios + scrolls the party already knows. */
export function sellVendorTrash(
  party: Character[],
  inv: InventoryStack[],
): { inv: InventoryStack[]; gold: number; scrollsSold: number; curiosSold: number } {
  let gold = 0;
  let scrollsSold = 0;
  let curiosSold = 0;
  let next = [...inv];
  for (const st of inv) {
    const def = ITEMS[st.itemId];
    if (!def) continue;
    let sellCount = 0;
    if (CURIO_IDS.includes(st.itemId)) {
      sellCount = st.count;
      curiosSold += sellCount;
    } else if (def.teachesSpell && spellKnownByParty(party, def.teachesSpell)) {
      sellCount = st.count;
      scrollsSold += sellCount;
    } else if (!canSellToVendor(st.itemId)) {
      continue;
    } else {
      continue;
    }
    if (sellCount <= 0) continue;
    gold += partySellPrice(def) * sellCount;
    next = next
      .map((s) => (s.itemId === st.itemId ? { ...s, count: s.count - sellCount } : s))
      .filter((s) => s.count > 0);
  }
  return { inv: addGold(next, gold), gold, scrollsSold, curiosSold };
}

/** Simple restock shopper: refill basics if purse allows. */
export function autoBuyFromShop(
  inv: InventoryStack[],
  offers: ShopOffer[],
): { inv: InventoryStack[]; spent: number } {
  let spent = 0;
  let next = [...inv];
  const want: ItemId[] = ['potion-health', 'potion-mana', 'rations'];
  for (const id of want) {
    const have = next.find((s) => s.itemId === id)?.count ?? 0;
    const target = id === 'rations' ? 2 : 2;
    if (have >= target) continue;
    const offer = offers.find((o) => o.itemId === id && o.stock > 0);
    if (!offer) continue;
    const price = partyBuyPrice(ITEMS[id]);
    const purse = goldInInv(next);
    const need = target - have;
    const buy = Math.min(need, offer.stock, Math.floor(purse / price));
    if (buy <= 0) continue;
    spent += buy * price;
    next = addGold(next, -(buy * price));
    next = mergeInv(next, [{ itemId: id, count: buy }]);
    offer.stock -= buy;
  }
  return { inv: next, spent };
}

export function campfireEconomy(
  party: Character[],
  inv: InventoryStack[],
  flags: Set<string>,
  farm: FarmEconomy,
): { inv: InventoryStack[]; shop: ShopOffer[] } {
  const sold = sellVendorTrash(party, inv);
  farm.goldVendor += sold.gold;
  farm.scrollsSold += sold.scrollsSold;
  farm.curiosSold += sold.curiosSold;
  const shop = rollBayunShop(flags);
  const bought = autoBuyFromShop(sold.inv, shop);
  farm.goldShopSpend += bought.spent;
  return { inv: bought.inv, shop };
}

export function totalGold(farm: FarmEconomy): number {
  return farm.goldLoot + farm.goldVendor - farm.goldShopSpend;
}
