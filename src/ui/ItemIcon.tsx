/**
 * Procedural placeholder icon for inventory items. Pure CSS (colour block +
 * unicode glyph) — no PNG dependency. Lets us add new items instantly
 * without waiting on art generation. Existing PNG assets in
 * `/public/sprites/items/` are kept in the registry and can be wired back
 * in for shipping polish.
 */
import type { ItemDef, ItemId, ItemType } from '../data/items';

const COLOR_BY_TYPE: Record<ItemType, string> = {
  weapon: '#8a92a0',     // cool steel
  armor: '#7a5a3a',      // leather brown
  shield: '#5a8db5',     // tarnished metal-blue
  accessory: '#c9a64a',  // gold trim
  consumable: '#5fb56a', // generic green (overridden per-id)
  misc: '#6a6346',       // drab khaki
};

const COLOR_BY_ID: Partial<Record<ItemId, string>> = {
  'potion-health':   '#c8443a',
  'potion-mana':     '#5a8db5',
  'apprentice-staff':'#9b6dd1',
  'oak-wand':        '#9b6dd1',
  'arcane-tome':     '#7d5bd0',
  'archmage-staff':  '#b56dd1',
  'amulet-of-focus': '#9b6dd1',
  'mage-robe':       '#6d6dd1',
  'circlet-of-intellect': '#9b6dd1',
  'pendant-of-faith':     '#c8a64a',
};

const GLYPH_BY_ID: Partial<Record<ItemId, string>> = {
  sword:           '⚔',
  dagger:          '🗡',
  axe:             '⚒',
  mace:            '⚒',
  warhammer:       '⚒',
  greatsword:      '⚔',
  rapier:          '🗡',
  'kris-knife':    '🗡',
  'apprentice-staff':'✦',
  'oak-wand':      '✦',
  'arcane-tome':   '✶',
  'archmage-staff':'✦',
  'ring-of-might': '◍',
  'amulet-of-focus':'◈',
  'cloak-of-evasion':'◈',
  'amulet-of-vigor':'◈',
  'circlet-of-intellect':'◈',
  'pendant-of-faith':'◈',
  'potion-health': '⚗',
  'potion-mana':   '⚗',
  rations:         '◍',
};

const GLYPH_BY_TYPE: Record<ItemType, string> = {
  weapon: '⚔',
  armor: '☗',
  shield: '⛨',
  accessory: '◆',
  consumable: '⚗',
  misc: '?',
};

/** Icon tile for non-item resources (gold, XP) — same look as ItemIcon so
 *  reward lists read consistently. */
export function MiscIcon({
  color,
  glyph,
  size = 24,
}: {
  color: string;
  glyph: string;
  size?: number;
}) {
  const fontSize = Math.max(12, Math.floor(size * 0.62));
  return (
    <div className="item-icon" style={{ width: size, height: size, background: color, fontSize }}>
      <span className="item-icon-glyph">{glyph}</span>
    </div>
  );
}

export function ItemIcon({
  item,
  size = 32,
}: {
  item: ItemDef;
  size?: number;
}) {
  const color = COLOR_BY_ID[item.id] ?? COLOR_BY_TYPE[item.type];
  const glyph = GLYPH_BY_ID[item.id] ?? GLYPH_BY_TYPE[item.type];
  const fontSize = Math.max(12, Math.floor(size * 0.62));
  return (
    <div
      className="item-icon"
      style={{
        width: size,
        height: size,
        background: color,
        fontSize,
      }}
      aria-label={item.name}
    >
      <span className="item-icon-glyph">{glyph}</span>
    </div>
  );
}
