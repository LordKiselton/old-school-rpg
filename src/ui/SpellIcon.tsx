/**
 * Spell UI icon — PNG tile from `/sprites/spells/<id>.png` with glyph fallback
 * if the asset fails to load.
 */
import { useEffect, useState } from 'react';
import type { SpellDef, SpellId, SpellSchool } from '../data/spells';
import { assetUrl } from '../engine/asset-url';

const COLOR_BY_SCHOOL: Record<SpellSchool, string> = {
  mage: '#9b6dd1',
  cleric: '#c9a64a',
};

const GLYPH_BY_ID: Partial<Record<SpellId, string>> = {
  'magic-arrow':       '➷',
  'frost-shard':       '❅',
  fireball:            '☼',
  lightning:           '⚡',
  'venom-bolt':        '☣',
  'ice-nova':          '❆',
  'arcane-blast':      '✸',
  'chain-lightning':   '⚡',
  meteor:              '☄',
  disintegrate:        '✺',
  'cure-light-wounds': '✚',
  bless:               '✦',
  smite:               '†',
  'cure-wounds':       '✚',
  'shield-of-faith':   '⛨',
  'holy-bolt':         '☀',
  'prayer-of-healing': '❀',
  sanctuary:           '⛨',
  'greater-heal':      '✚',
  resurrection:        '☥',
};

export function spellIconPath(id: SpellId): string {
  return `/sprites/spells/${id}.png`;
}

export function SpellIcon({
  spell,
  size = 32,
}: {
  spell: SpellDef;
  size?: number;
}) {
  const url = spellIconPath(spell.id);
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [url]);

  if (!failed) {
    return (
      <img
        className="spell-icon spell-icon-img"
        src={assetUrl(url)}
        width={size}
        height={size}
        alt=""
        aria-label={spell.name}
        draggable={false}
        onError={() => setFailed(true)}
      />
    );
  }

  const color = COLOR_BY_SCHOOL[spell.school];
  const glyph = GLYPH_BY_ID[spell.id] ?? '✦';
  const fontSize = Math.max(16, Math.floor(size * 0.62));
  return (
    <div
      className="spell-icon"
      style={{
        width: size,
        height: size,
        background: color,
        fontSize,
      }}
      aria-label={spell.name}
    >
      <span className="item-icon-glyph">{glyph}</span>
    </div>
  );
}
