/**
 * Procedural placeholder icon for spells. Round-ish coloured block with a
 * single glyph. Colour by school, glyph by spell. No PNG dependency.
 */
import type { SpellDef, SpellId, SpellSchool } from '../data/spells';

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

export function SpellIcon({
  spell,
  size = 32,
}: {
  spell: SpellDef;
  size?: number;
}) {
  const color = COLOR_BY_SCHOOL[spell.school];
  const glyph = GLYPH_BY_ID[spell.id] ?? '✦';
  const fontSize = Math.max(12, Math.floor(size * 0.62));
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
