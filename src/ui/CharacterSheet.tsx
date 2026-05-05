import { useGame } from '../engine/state';
import { CLASSES, ATTRIBUTE_LABEL, type Attribute } from '../data/classes';
import {
  baseAttack,
  baseDefense,
  effectiveStats,
  xpProgressInLevel,
  XP_FOR_LEVEL,
} from '../party/character';
import { Portrait } from '../party/portraits';
import { OverlayTabs } from './OverlayTabs';

const ATTR_LIST: Attribute[] = ['str', 'int', 'dex', 'con', 'luck'];

const STATUS_LABEL: Record<string, string> = {
  ok: 'В порядке',
  unconscious: 'Без сознания',
  dead: 'Мёртв',
};

export function CharacterSheet() {
  const party = useGame((s) => s.party);
  const activeHeroIdx = useGame((s) => s.activeHeroIdx);
  const setActiveHeroIdx = useGame((s) => s.setActiveHeroIdx);
  const setOverlay = useGame((s) => s.setOverlay);

  if (!party) return null;
  const hero = party[activeHeroIdx] ?? party[0];
  const cls = CLASSES[hero.classId];
  const stats = effectiveStats(hero);
  const xpProg = xpProgressInLevel(hero);
  const atMaxLevel = hero.level >= XP_FOR_LEVEL.length - 1;
  const xpPct = atMaxLevel ? 100 : Math.min(100, (xpProg.current / xpProg.needed) * 100);

  return (
    <div className="overlay-root" onClick={() => setOverlay(null)}>
      <div className="overlay-panel character-sheet" onClick={(e) => e.stopPropagation()}>
        <OverlayTabs active="character" />

        {/* Hero strip — text-only (no portraits, smaller footprint) */}
        <div className="hero-strip slim">
          {party.map((c, i) => (
            <button
              key={c.id}
              className={`hero-tab status-${c.status}${i === activeHeroIdx ? ' on' : ''}`}
              onClick={() => setActiveHeroIdx(i)}
            >
              <span className="hero-tab-name">{c.name}</span>
              <span className="hero-tab-class">
                {CLASSES[c.classId].name} · ур.{c.level} · {c.hp}/{c.hpMax} HP
              </span>
            </button>
          ))}
        </div>

        <div className="sheet-body">
          {/* Left column: portrait + identity + xp */}
          <div className="sheet-portrait-col">
            <div className="sheet-portrait-frame">
              <Portrait
                classId={hero.classId}
                gender={hero.gender}
                portraitId={hero.portraitId}
                size={140}
              />
            </div>
            <div className="sheet-name">{hero.name}</div>
            <div className="sheet-class">{cls.name} · уровень {hero.level}</div>
            <div className={`sheet-status status-${hero.status}`}>
              {STATUS_LABEL[hero.status]}
            </div>

            <div className="sheet-xp">
              <div className="sheet-xp-label">
                <span>Опыт</span>
                <span>
                  {atMaxLevel
                    ? 'максимум'
                    : `${xpProg.current} / ${xpProg.needed}`}
                </span>
              </div>
              <div className="xp-bar">
                <div className="xp-bar-fill" style={{ width: `${xpPct}%` }} />
              </div>
            </div>
          </div>

          {/* Middle: attributes + skill */}
          <div className="sheet-attrs-col">
            <div className="overlay-section-title">Атрибуты</div>
            <ul className="sheet-attrs">
              {ATTR_LIST.map((a) => (
                <li key={a}>
                  <span className={a === cls.primaryAttr ? 'attr-name primary' : 'attr-name'}>
                    {ATTRIBUTE_LABEL[a]}
                    {a === cls.primaryAttr && <span className="primary-tag"> ★</span>}
                  </span>
                  <span className="attr-val">{hero.attributes[a]}</span>
                </li>
              ))}
            </ul>

          </div>

          {/* Right: derived stats */}
          <div className="sheet-derived-col">
            <div className="overlay-section-title">Боевые показатели</div>
            <ul className="sheet-derived">
              <li title={`HP пул: ${hero.hpMax} = баз. ${CLASSES[hero.classId].baseHp} + CON ${hero.attributes.con} × ${CLASSES[hero.classId].hpPerCon} + ур.${hero.level - 1} × 4`}>
                <span>HP</span>
                <span className="val">{hero.hp} / {hero.hpMax}</span>
              </li>
              {hero.manaMax > 0 && (
                <li title={`Мана: ${hero.manaMax} = баз. ${CLASSES[hero.classId].baseMana} + INT ${hero.attributes.int} × ${CLASSES[hero.classId].manaPerInt} + ур.${hero.level - 1} × 2`}>
                  <span>Мана</span>
                  <span className="val">{hero.mana} / {hero.manaMax}</span>
                </li>
              )}
              <li title={`ATK = базовая ${baseAttack(hero)} (cls.baseAttack ${CLASSES[hero.classId].baseAttack} + STR ${hero.attributes.str}/4) + бонус снаряги ${stats.attackBonus} = ${stats.attack}`}>
                <span>Атака</span>
                <span className="val">
                  {baseAttack(hero)}
                  {stats.attackBonus !== 0 && (
                    <span className="bonus">
                      {' '}{stats.attackBonus > 0 ? `+${stats.attackBonus}` : stats.attackBonus}
                    </span>
                  )}
                  {' '}= {stats.attack}
                </span>
              </li>
              <li title={`DEF = базовая ${baseDefense(hero)} (cls.baseDefense ${CLASSES[hero.classId].baseDefense} + DEX ${hero.attributes.dex}/6) + бонус снаряги ${stats.defenseBonus} = ${stats.defense}`}>
                <span>Защита</span>
                <span className="val">
                  {baseDefense(hero)}
                  {stats.defenseBonus !== 0 && (
                    <span className="bonus">
                      {' '}{stats.defenseBonus > 0 ? `+${stats.defenseBonus}` : stats.defenseBonus}
                    </span>
                  )}
                  {' '}= {stats.defense}
                </span>
              </li>
              <li title="Инициатива в бою — герои с большим DEX ходят раньше">
                <span>Инициатива (DEX)</span>
                <span className="val">{hero.attributes.dex}</span>
              </li>
              <li title="Передний ряд получает удары от ближнего боя; задний — только дистанционные/магия">
                <span>Боевой ряд</span>
                <span className={`val row-tag row-${hero.row}`}>
                  {hero.row === 'front' ? '▣ Передний' : '▢ Задний'}
                </span>
              </li>
            </ul>
          </div>
        </div>

        {/* Featured class skill — full width below body */}
        <div className="sheet-class-skill">
          <div className="class-skill-header">
            <span className="class-skill-glyph" style={{ color: cls.color }}>{cls.glyph}</span>
            <div className="class-skill-meta">
              <div className="class-skill-name">{cls.skill.name}</div>
              <div className="class-skill-class">Класс-скилл · {cls.name}</div>
            </div>
            <div className="class-skill-todo">— Phase C.10 —</div>
          </div>
          <div className="class-skill-desc">{cls.skill.description}</div>
        </div>

        {/* Future-section placeholder (just statuses + achievements left) */}
        <div className="sheet-future">
          <span>Статусы · позже</span>
          <span>Достижения · позже</span>
        </div>
      </div>
    </div>
  );
}
