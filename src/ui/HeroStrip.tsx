import { useGame } from '../engine/state';
import { CLASSES } from '../data/classes';

/** Shared hero selector used across all overlay screens (inventory / spells /
 *  sheet). Identity only — name · class · level. HP/mana live in the window
 *  body, so the strip never duplicates those numbers and looks identical
 *  everywhere. `data-hero-id` lets heal/mana VFX target a specific tab. */
export function HeroStrip() {
  const party = useGame((s) => s.party);
  const activeHeroIdx = useGame((s) => s.activeHeroIdx);
  const setActiveHeroIdx = useGame((s) => s.setActiveHeroIdx);
  if (!party) return null;
  return (
    <div className="hero-strip slim">
      {party.map((c, i) => (
        <button
          key={c.id}
          data-hero-id={c.id}
          className={`hero-tab status-${c.status}${i === activeHeroIdx ? ' on' : ''}`}
          onClick={() => setActiveHeroIdx(i)}
        >
          <span className="hero-tab-name">{c.name}</span>
          <span className="hero-tab-class">
            {CLASSES[c.classId].name} · ур.{c.level}
          </span>
        </button>
      ))}
    </div>
  );
}
