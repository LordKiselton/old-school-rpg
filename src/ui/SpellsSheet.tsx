/**
 * Spells overlay — per-hero spellbook. Compact fixed-size cards (icon + name +
 * tier/cost) with a Diablo-style hover tooltip carrying the full detail
 * (school, target, mana, effect numbers, status riders, description). Mirrors
 * the inventory's hover affordance so the two screens feel consistent.
 */
import { useState } from 'react';
import { useGame } from '../engine/state';
import { CLASSES } from '../data/classes';
import { SPELLS, type SpellDef, type SpellId } from '../data/spells';
import { OverlayTabs } from './OverlayTabs';
import { SpellIcon } from './SpellIcon';

const TARGET_LABEL: Record<string, string> = {
  enemy: 'Один враг',
  'aoe-enemies': 'Все враги',
  ally: 'Один союзник',
  'all-allies': 'Вся партия',
  self: 'На себя',
  'dead-ally': 'Павший союзник',
};

const SCHOOL_LABEL: Record<string, string> = {
  mage: 'Магия',
  cleric: 'Жречество',
};

const EFFECT_LABEL: Record<string, string> = {
  damage: 'Урон',
  heal: 'Лечение',
  'heal-all': 'Лечение всех',
  shield: 'Щит',
  'buff-attack': 'Усиление атаки',
  revive: 'Воскрешение',
};

/** Detail rows for the hover tooltip. Keeps the card itself minimal. */
function detailRows(sp: SpellDef): { label: string; value: string; good?: boolean }[] {
  const rows: { label: string; value: string; good?: boolean }[] = [];
  rows.push({ label: 'Школа', value: SCHOOL_LABEL[sp.school] ?? sp.school });
  rows.push({ label: 'Тир', value: String(sp.tier) });
  rows.push({ label: 'Цель', value: TARGET_LABEL[sp.target] ?? sp.target });
  rows.push({ label: 'Мана', value: `${sp.manaCost}` });

  switch (sp.effect) {
    case 'damage':
      rows.push({ label: 'Урон (база)', value: `${sp.basePower} + d4 + INT/FAITH`, good: true });
      break;
    case 'heal':
    case 'heal-all':
      rows.push({ label: 'Лечение (база)', value: `${sp.basePower} + d4 + бонус`, good: true });
      break;
    case 'shield':
      rows.push({ label: 'Щит (база)', value: `${sp.basePower} + бонус`, good: true });
      break;
    case 'buff-attack':
      rows.push({ label: 'Бонус атаки', value: `+${sp.buffAttack ?? 0}`, good: true });
      rows.push({ label: 'Длительность', value: `${sp.duration ?? 0} р.` });
      break;
    case 'revive':
      rows.push({ label: 'Возврат HP (база)', value: `${sp.basePower} + бонус`, good: true });
      break;
  }
  if (sp.rider) {
    const kind = sp.rider.status === 'stun' ? 'Оглушение' : 'Яд';
    const extra = sp.rider.status === 'poison' && sp.rider.power ? ` (${sp.rider.power}/ход)` : '';
    rows.push({ label: kind, value: `${Math.round(sp.rider.chance * 100)}%, ${sp.rider.turns} р.${extra}` });
  }
  return rows;
}

export function SpellsSheet() {
  const party = useGame((s) => s.party);
  const activeHeroIdx = useGame((s) => s.activeHeroIdx);
  const setActiveHeroIdx = useGame((s) => s.setActiveHeroIdx);
  const setOverlay = useGame((s) => s.setOverlay);

  const [hoverId, setHoverId] = useState<SpellId | null>(null);
  const [mouse, setMouse] = useState({ x: 0, y: 0 });

  if (!party) return null;
  const hero = party[activeHeroIdx] ?? party[0];
  const cls = CLASSES[hero.classId];
  const spells = hero.spells.map((id) => SPELLS[id]).filter(Boolean);

  const tipDef = hoverId ? SPELLS[hoverId] : null;
  const TIP_W = 280, TIP_H = 280;
  const tipLeft = Math.min(mouse.x + 18, window.innerWidth - TIP_W - 12);
  const tipTop = Math.min(Math.max(mouse.y - 10, 12), window.innerHeight - TIP_H - 12);

  return (
    <div className="overlay-root" onClick={() => setOverlay(null)}>
      <div
        className="overlay-panel character-sheet"
        onClick={(e) => e.stopPropagation()}
        onMouseMove={(e) => setMouse({ x: e.clientX, y: e.clientY })}
      >
        <OverlayTabs active="spells" />

        {/* Hero strip — text-only */}
        <div className="hero-strip slim">
          {party.map((c, i) => (
            <button
              key={c.id}
              className={`hero-tab status-${c.status}${i === activeHeroIdx ? ' on' : ''}`}
              onClick={() => setActiveHeroIdx(i)}
            >
              <span className="hero-tab-name">{c.name}</span>
              <span className="hero-tab-class">
                {CLASSES[c.classId].name}
                {c.manaMax > 0 && ` · мана ${c.mana}/${c.manaMax}`}
              </span>
            </button>
          ))}
        </div>

        <div className="spells-body">
          <div className="spells-header">
            <div>
              <div className="spells-hero-name">{hero.name}</div>
              <div className="spells-hero-meta">
                {cls.name}
                {hero.manaMax > 0 && (
                  <> · мана <b>{hero.mana}</b> / {hero.manaMax}</>
                )}
              </div>
            </div>
            <div className="spells-known-count">
              известно: <b>{spells.length}</b>
            </div>
          </div>

          {spells.length === 0 ? (
            <div className="spells-empty">
              {hero.manaMax > 0
                ? 'Не известно ни одного заклинания. Изучи из свитка.'
                : 'Этот класс не использует магию.'}
            </div>
          ) : (
            <div className="spells-scroll">
              <ul className="spells-grid">
                {spells.map((sp) => (
                  <li
                    key={sp.id}
                    className={`spell-card${hoverId === sp.id ? ' hover' : ''}`}
                    onMouseEnter={() => setHoverId(sp.id)}
                    onMouseLeave={() => setHoverId((h) => (h === sp.id ? null : h))}
                  >
                    <SpellIcon spell={sp} size={40} />
                    <div className="spell-card-meta">
                      <div className="spell-card-name">{sp.name}</div>
                      <div className="spell-card-tags">
                        Тир {sp.tier}
                        <span className="spell-card-cost"> · {sp.manaCost} M</span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="sheet-future">
          <span>Свитки изучения · инвентарь</span>
          <span>Школы магии · позже</span>
        </div>
      </div>

      {/* Floating detail tooltip (mirrors the inventory item tooltip). */}
      {tipDef && (
        <div className="item-tooltip" style={{ left: tipLeft, top: tipTop }}>
          <div className="tt-head">
            <SpellIcon spell={tipDef} size={34} />
            <div>
              <div className="tt-name">{tipDef.name}</div>
              <div className="tt-type">{EFFECT_LABEL[tipDef.effect] ?? tipDef.effect}</div>
            </div>
          </div>
          <ul className="tt-stats">
            {detailRows(tipDef).map((r) => (
              <li key={r.label}>
                <span>{r.label}</span>
                <span className={r.good ? 'v' : undefined}>{r.value}</span>
              </li>
            ))}
          </ul>
          {tipDef.description && <p className="tt-desc">{tipDef.description}</p>}
        </div>
      )}
    </div>
  );
}
