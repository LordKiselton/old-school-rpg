/**
 * Spells overlay — dedicated tab for the per-hero spellbook. Pulled out of
 * Character Sheet so the spellbook has room to breathe (10-15 spells per
 * hero in the demo target) and so future Phase F.27 actions (learn from
 * book, forget, hotkey) have UI-space.
 */
import { useGame } from '../engine/state';
import { CLASSES } from '../data/classes';
import { SPELLS } from '../data/spells';
import { OverlayTabs } from './OverlayTabs';
import { SpellIcon } from './SpellIcon';

const TARGET_LABEL: Record<string, string> = {
  enemy: 'один враг',
  'aoe-enemies': 'все враги',
  ally: 'один союзник',
  self: 'на себя',
};

export function SpellsSheet() {
  const party = useGame((s) => s.party);
  const activeHeroIdx = useGame((s) => s.activeHeroIdx);
  const setActiveHeroIdx = useGame((s) => s.setActiveHeroIdx);
  const setOverlay = useGame((s) => s.setOverlay);

  if (!party) return null;
  const hero = party[activeHeroIdx] ?? party[0];
  const cls = CLASSES[hero.classId];
  const spells = hero.spells.map((id) => SPELLS[id]).filter(Boolean);

  return (
    <div className="overlay-root" onClick={() => setOverlay(null)}>
      <div className="overlay-panel character-sheet" onClick={(e) => e.stopPropagation()}>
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
                ? 'Не известно ни одного заклинания. Изучи из книги или у наставника.'
                : 'Этот класс не использует магию.'}
            </div>
          ) : (
            <ul className="spells-grid">
              {spells.map((sp) => (
                <li key={sp.id} className="spell-card">
                  <div className="spell-card-head">
                    <SpellIcon spell={sp} size={48} />
                    <div className="spell-card-meta">
                      <div className="spell-card-name">{sp.name}</div>
                      <div className="spell-card-tags">
                        <span>тир {sp.tier}</span>
                        <span> · {TARGET_LABEL[sp.target] ?? sp.target}</span>
                        <span className="spell-card-cost"> · {sp.manaCost} M</span>
                      </div>
                    </div>
                  </div>
                  <p className="spell-card-desc">{sp.description}</p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="sheet-future">
          <span>Изучение из книг · Phase F.27</span>
          <span>Школы магии · позже</span>
        </div>
      </div>
    </div>
  );
}
