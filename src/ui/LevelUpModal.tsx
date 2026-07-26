/**
 * Level-up reward — appears in the dungeon when a hero has banked free
 * characteristic points (milestone levels). Shows what the class grew
 * automatically and lets the player spend the free point(s), then confirm.
 */
import { useGame } from '../engine/state';
import { playSfx } from '../engine/audio';
import { CLASSES, ATTRIBUTE_LABEL, type Attribute } from '../data/classes';
import { STAT_HARD_CAP } from '../party/character';

const ATTR_ORDER: Attribute[] = ['str', 'dex', 'con', 'int', 'faith'];

export function LevelUpModal() {
  const party = useGame((s) => s.party);
  const scene = useGame((s) => s.scene);
  const overlay = useGame((s) => s.overlay);
  const spend = useGame((s) => s.spendCharacteristicPoint);

  if (scene !== 'dungeon' || overlay) return null;
  const heroes = (party ?? []).filter((c) => c.pendingPoints > 0 && c.status !== 'dead');
  if (heroes.length === 0) return null;

  return (
    <div className="overlay-root">
      <div className="levelup-panel" onClick={(e) => e.stopPropagation()}>
        <div className="levelup-title">Повышение уровня</div>
        <div className="levelup-sub">Распределите свободные очки характеристик</div>

        {heroes.map((c) => {
          const cls = CLASSES[c.classId];
          return (
            <div key={c.id} className="levelup-hero">
              <div className="levelup-hero-head">
                <span className="levelup-hero-name">{c.name}</span>
                <span className="levelup-hero-lvl">ур. {c.level}</span>
                <span className="levelup-points">очки: {c.pendingPoints}</span>
              </div>
              <div className="levelup-auto">
                Класс растит сам: {ATTRIBUTE_LABEL[cls.primaryAttr]} · {ATTRIBUTE_LABEL[cls.secondaryAttr]}
              </div>
              <ul className="levelup-attrs">
                {ATTR_ORDER.map((a) => {
                  const v = c.attributes[a];
                  const capped = v >= STAT_HARD_CAP;
                  const canSpend = c.pendingPoints > 0 && !capped;
                  return (
                    <li key={a}>
                      <span className="la-name">{ATTRIBUTE_LABEL[a]}</span>
                      <span className="la-val">{v}</span>
                      <button
                        className="la-plus"
                        disabled={!canSpend}
                        title={capped ? 'Максимум' : 'Вложить очко'}
                        onClick={() => { playSfx('ui_click'); spend(c.id, a); }}
                      >
                        +
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}

        <div className="levelup-foot">Потратьте все очки, чтобы продолжить.</div>
      </div>
    </div>
  );
}
