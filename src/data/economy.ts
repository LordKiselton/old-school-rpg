import type { ItemDef, ItemId } from './items';
import { ITEMS, itemValue, sellValue } from './items';

/** Player buys from vendor at markup over base item value. */
export const VENDOR_MARKUP = 1.55;

/** Player sells to vendor below base value (slightly under generic sellValue 0.4). */
export const VENDOR_BUY_RATE = 0.38;

export function vendorSellPrice(def: ItemDef): number {
  return Math.max(1, Math.ceil(itemValue(def) * VENDOR_MARKUP));
}

export function vendorBuyPrice(def: ItemDef): number {
  return Math.max(1, Math.floor(itemValue(def) * VENDOR_BUY_RATE));
}

/** Gold the party receives when selling one unit to Bayun. */
export function partySellPrice(def: ItemDef): number {
  return vendorBuyPrice(def);
}

/** Gold the party pays when buying one unit from Bayun. */
export function partyBuyPrice(def: ItemDef): number {
  return vendorSellPrice(def);
}

/** Items that cannot be sold to vendors (quest / currency). */
export const VENDOR_NO_SELL: ReadonlySet<string> = new Set([
  'gold',
  'monster-door-key',
  'minotaur-horn',
]);

export function canSellToVendor(itemId: ItemId): boolean {
  if (VENDOR_NO_SELL.has(itemId)) return false;
  return ITEMS[itemId] != null;
}

/** Reference sell price for UI hints (matches party sell to vendor). */
export function displaySellPrice(def: ItemDef): number {
  return partySellPrice(def);
}

/** For comparison with generic junk sell (40% buy price). */
export function genericSellPrice(def: ItemDef): number {
  return sellValue(def);
}
