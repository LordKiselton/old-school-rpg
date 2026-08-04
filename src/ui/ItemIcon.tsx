/**
 * Inventory item icon — PNG tile from `ItemDef.spritePath` with glyph
 * fallback if the asset is missing or fails to load.
 */
import { useEffect, useState } from 'react';
import type { ItemDef, ItemId, ItemType } from '../data/items';
import { assetUrl } from '../engine/asset-url';

const COLOR_BY_TYPE: Record<ItemType, string> = {
  weapon: '#8a92a0',
  armor: '#7a5a3a',
  shield: '#5a8db5',
  accessory: '#c9a64a',
  consumable: '#5fb56a',
  misc: '#6a6346',
};

const COLOR_BY_ID: Partial<Record<ItemId, string>> = {
  'potion-health': '#c8443a',
  'potion-mana': '#5a8db5',
  gold: '#c9a64a',
  'apprentice-staff': '#9b6dd1',
  'oak-wand': '#9b6dd1',
  'arcane-tome': '#7d5bd0',
  'archmage-staff': '#b56dd1',
  'amulet-of-focus': '#9b6dd1',
  'mage-robe': '#6d6dd1',
  'circlet-of-intellect': '#9b6dd1',
  'pendant-of-faith': '#c8a64a',
};

const GLYPH_BY_ID: Partial<Record<ItemId, string>> = {
  sword: '⚔',
  dagger: '🗡',
  axe: '⚒',
  mace: '⚒',
  warhammer: '⚒',
  greatsword: '⚔',
  rapier: '🗡',
  'kris-knife': '🗡',
  'apprentice-staff': '✦',
  'oak-wand': '✦',
  'arcane-tome': '✶',
  'archmage-staff': '✦',
  'ring-of-might': '◍',
  'amulet-of-focus': '◈',
  'cloak-of-evasion': '◈',
  'amulet-of-vigor': '◈',
  'circlet-of-intellect': '◈',
  'pendant-of-faith': '◈',
  'potion-health': '⚗',
  'potion-mana': '⚗',
  rations: '◍',
  'silver-key': '🗝️',
  'monster-door-key': '🔑',
  'minotaur-horn': '♮',
  gold: '★',
};

const GLYPH_BY_TYPE: Record<ItemType, string> = {
  weapon: '⚔',
  armor: '☗',
  shield: '⛨',
  accessory: '◆',
  consumable: '⚗',
  misc: '?',
};

/** Icon tile for non-item resources (XP, etc.) — PNG when available, glyph fallback. */
export function MiscIcon({
  color,
  glyph,
  size = 24,
  spritePath,
  label,
}: {
  color: string;
  glyph: string;
  size?: number;
  spritePath?: string;
  label?: string;
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [spritePath]);

  if (spritePath && !failed) {
    return (
      <img
        className="item-icon item-icon-img"
        src={assetUrl(spritePath)}
        width={size}
        height={size}
        alt=""
        aria-label={label}
        draggable={false}
        onError={() => setFailed(true)}
      />
    );
  }

  const fontSize = Math.max(16, Math.floor(size * 0.62));
  return (
    <div
      className="item-icon"
      style={{ width: size, height: size, background: color, fontSize }}
      aria-label={label}
    >
      <span className="item-icon-glyph">{glyph}</span>
    </div>
  );
}

/** Experience reward icon (victory haul, quest rewards). */
export const XP_ICON_PATH = '/sprites/ui/xp.png';

export function XpIcon({ size = 32 }: { size?: number }) {
  return (
    <MiscIcon
      color="#5a8db5"
      glyph="↑"
      size={size}
      spritePath={XP_ICON_PATH}
      label="Опыт"
    />
  );
}

function GlyphFallback({
  item,
  size,
}: {
  item: ItemDef;
  size: number;
}) {
  const color = COLOR_BY_ID[item.id] ?? COLOR_BY_TYPE[item.type];
  const glyph = GLYPH_BY_ID[item.id] ?? GLYPH_BY_TYPE[item.type];
  const fontSize = Math.max(16, Math.floor(size * 0.62));
  return (
    <div
      className="item-icon"
      style={{ width: size, height: size, background: color, fontSize }}
      aria-label={item.name}
    >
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
  const url = item.spritePath;
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [url]);

  if (url && !failed) {
    return (
      <img
        className="item-icon item-icon-img"
        src={assetUrl(url)}
        width={size}
        height={size}
        alt=""
        aria-label={item.name}
        draggable={false}
        onError={() => setFailed(true)}
      />
    );
  }

  return <GlyphFallback item={item} size={size} />;
}
