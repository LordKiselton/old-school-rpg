import { useState } from 'react';
import { useGame } from '../engine/state';
import { CLASSES, ATTRIBUTE_LABEL, type Attribute } from '../data/classes';
import {
  effectiveStats,
  effectiveAttr,
  xpProgressInLevel,
  XP_FOR_LEVEL,
} from '../party/character';
import { getCritChance, HIT_BASE } from '../combat/engine';
import { DTYPE_LABEL } from '../combat/damage';
import { formatDice } from '../combat/dice';
import { STAT_HARD_CAP } from '../party/character';
import { SKILLS } from '../data/character-skills';
import { Portrait } from '../party/portraits';
import { OverlayTabs } from './OverlayTabs';
import { HeroStrip } from './HeroStrip';

const ATTR_LIST: Attribute[] = ['str', 'int', 'dex', 'con', 'faith'];

const STATUS_LABEL: Record<string, string> = {
  ok: 'В порядке',
  unconscious: 'Без сознания',
  dead: 'Мёртв',
};

interface Hint { title: string; body: string }

const ATTR_HINT: Record<Attribute, Hint> = {
  str: {
    title: 'Сила',
    body: 'Грубая телесная мощь. Усиливает удары тяжёлым оружием — мечами, топорами, булавами — и позволяет владеть громоздкой бронёй и двуручным оружием.',
  },
  int: {
    title: 'Интеллект',
    body: 'Отточенность ума и знание тайных формул. Делает заклинания мага разрушительнее и углубляет его запас маны.',
  },
  dex: {
    title: 'Ловкость',
    body: 'Проворство рук и быстрота реакции. Помогает попадать по врагу и уклоняться от ударов, даёт право ходить раньше в бою и питает лёгкие клинки.',
  },
  con: {
    title: 'Выносливость',
    body: 'Крепость тела и упрямство жить. Увеличивает запас здоровья и закаляет плоть, отводя часть физического урона.',
  },
  faith: {
    title: 'Вера',
    body: 'Сила убеждённости и связь с высшими покровителями. Делает молитвы и чудеса жреца мощнее и расширяет его запас маны.',
  },
};

const DERIVED_HINT: Record<string, Hint> = {
  hp: {
    title: 'Здоровье',
    body: 'Запас жизненных сил. Когда он иссякает, герой падает без сознания и выбывает из боя до тех пор, пока его не поднимут.',
  },
  mana: {
    title: 'Мана',
    body: 'Источник магической энергии. Каждое заклинание черпает из него; без маны творить чары нельзя.',
  },
  attack: {
    title: 'Атака',
    body: 'Сила удара в ближнем бою. Складывается из выучки класса, профильного атрибута и оружия в руках. Чем выше — тем больше урона пробивает сквозь защиту врага.',
  },
  defense: {
    title: 'Защита',
    body: 'Единая телесная стойкость: крепость сложения (Выносливость), выучка класса и надетая броня. Вычитается из каждого физического удара по герою.',
  },
  spellPower: {
    title: 'Сила заклинаний',
    body: 'Дар, усиленный посохами, жезлами и святынями. Плоской добавкой усиливает урон и лечение каждого заклинания.',
  },
  dualWield: {
    title: 'Парные атаки',
    body: 'Два лёгких клинка в обеих руках позволяют нанести второй удар за ход — слабее основного, но опасный в умелых руках.',
  },
  init: {
    title: 'Инициатива',
    body: 'Очерёдность хода в бою (d20 + Ловкость). Проворные бойцы действуют первыми и могут ударить, пока враг ещё медлит.',
  },
  crit: {
    title: 'Шанс крита',
    body: 'Вероятность критического удара (двойной урон). Растёт от Ловкости.',
  },
  dodge: {
    title: 'Уклонение',
    body: 'Шанс увернуться от удара обычного врага. Растёт от Ловкости — задний ряд и проворные бойцы избегают части атак.',
  },
  row: {
    title: 'Боевой ряд',
    body: 'Передний ряд принимает удары ближнего боя на себя. Задний прикрыт союзниками, но достать врага оттуда можно лишь стрелами и магией.',
  },
};

export function CharacterSheet() {
  const party = useGame((s) => s.party);
  const activeHeroIdx = useGame((s) => s.activeHeroIdx);
  const setOverlay = useGame((s) => s.setOverlay);
  const spendPoint = useGame((s) => s.spendCharacteristicPoint);

  const [hint, setHint] = useState<Hint | null>(null);
  const [mouse, setMouse] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  if (!party) return null;
  const hero = party[activeHeroIdx] ?? party[0];
  const cls = CLASSES[hero.classId];
  const stats = effectiveStats(hero);
  const effDex = effectiveAttr(hero, 'dex');
  const critPct = getCritChance(hero);
  // Dodge vs a typical skeleton (DEX 8, accuracy 4): it hits on d20 > effDex−5,
  // so dodge% = the share of d20 faces that miss.
  const dodgePct = Math.round(Math.max(0, Math.min(20, effDex - (HIT_BASE - 2))) / 20 * 100);
  const xpProg = xpProgressInLevel(hero);
  const atMaxLevel = hero.level >= XP_FOR_LEVEL.length - 1;
  const xpPct = atMaxLevel ? 100 : Math.min(100, (xpProg.current / xpProg.needed) * 100);

  const TIP_W = 260;
  const TIP_H = 150;
  const tipLeft = Math.min(mouse.x + 18, window.innerWidth - TIP_W - 12);
  const tipTop = Math.min(Math.max(mouse.y - 10, 12), window.innerHeight - TIP_H - 12);

  const hov = (h: Hint) => ({
    onMouseEnter: () => setHint(h),
    onMouseLeave: () => setHint(null),
  });

  return (
    <div className="overlay-root" onClick={() => setOverlay(null)}>
      <div
        className="overlay-panel character-sheet"
        onClick={(e) => e.stopPropagation()}
        onMouseMove={(e) => setMouse({ x: e.clientX, y: e.clientY })}
      >
        <OverlayTabs active="character" />

        <HeroStrip />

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
                  {atMaxLevel ? 'максимум' : `${xpProg.current} / ${xpProg.needed}`}
                </span>
              </div>
              <div className="xp-bar">
                <div className="xp-bar-fill" style={{ width: `${xpPct}%` }} />
              </div>
            </div>
          </div>

          {/* Middle: characteristics */}
          <div className="sheet-attrs-col">
            <div className="overlay-section-title">Характеристики</div>
            {hero.pendingPoints > 0 && (
              <div className="sheet-points">Свободные очки: <b>{hero.pendingPoints}</b></div>
            )}
            <ul className="sheet-attrs">
              {ATTR_LIST.map((a) => (
                <li key={a} className="hint-row" {...hov(ATTR_HINT[a])}>
                  <span className={a === cls.primaryAttr ? 'attr-name primary' : 'attr-name'}>
                    {ATTRIBUTE_LABEL[a]}
                    {a === cls.primaryAttr && <span className="primary-tag"> ★</span>}
                  </span>
                  <span className="attr-val">{hero.attributes[a]}</span>
                  {hero.pendingPoints > 0 && hero.attributes[a] < STAT_HARD_CAP && (
                    <button className="pb-btn" onClick={() => spendPoint(hero.id, a)} title="Вложить очко">+</button>
                  )}
                </li>
              ))}
            </ul>

            <div className="overlay-section-title" style={{ marginTop: 10 }}>Навыки</div>
            <ul className="sheet-skills">
              {hero.skills.length === 0 && <li className="sheet-skills-none">нет</li>}
              {hero.skills.map((sid) => (
                <li
                  key={sid}
                  className="hint-row skill-row"
                  {...hov({ title: SKILLS[sid].name, body: SKILLS[sid].description })}
                >
                  {SKILLS[sid].name}
                </li>
              ))}
            </ul>
          </div>

          {/* Right: derived stats */}
          <div className="sheet-derived-col">
            <div className="overlay-section-title">Боевые показатели</div>
            <ul className="sheet-derived">
              <li className="hint-row" {...hov(DERIVED_HINT.hp)}>
                <span>HP</span>
                <span className="val">{hero.hp} / {hero.hpMax}</span>
              </li>
              <li className="hint-row" {...hov(DERIVED_HINT.mana)}>
                <span>Мана</span>
                <span className={hero.manaMax > 0 ? 'val' : 'val muted'}>
                  {hero.manaMax > 0 ? `${hero.mana} / ${hero.manaMax}` : '—'}
                </span>
              </li>
              <li className="hint-row" {...hov(DERIVED_HINT.attack)}>
                <span>Урон</span>
                <span className="val">{formatDice(stats.meleeDamage)}</span>
              </li>
              <li className="hint-row" {...hov(DERIVED_HINT.defense)}>
                <span>Защита</span>
                <span className="val">{stats.defense}</span>
              </li>
              {stats.spellPower > 0 && (
                <li className="hint-row" {...hov(DERIVED_HINT.spellPower)}>
                  <span>Сила заклинаний</span>
                  <span className="val">+{stats.spellPower}</span>
                </li>
              )}
              <li className="hint-row" {...hov(DERIVED_HINT.crit)}>
                <span>Шанс крита</span>
                <span className="val">{critPct}%</span>
              </li>
              <li className="hint-row" {...hov(DERIVED_HINT.dodge)}>
                <span>Уклонение</span>
                <span className="val">{dodgePct}%</span>
              </li>
              {stats.dualWield && (
                <li className="hint-row" {...hov(DERIVED_HINT.dualWield)}>
                  <span>Парные атаки</span>
                  <span className="val">⚔⚔</span>
                </li>
              )}
              <li className="hint-row" {...hov(DERIVED_HINT.init)}>
                <span>Инициатива</span>
                <span className="val">+{effDex}</span>
              </li>
              <li className="hint-row" {...hov(DERIVED_HINT.row)}>
                <span>Боевой ряд</span>
                <span className={`val row-tag row-${hero.row}`}>
                  {hero.row === 'front' ? '▣ Передний' : '▢ Задний'}
                </span>
              </li>
            </ul>

            <div className="sheet-resists">
              <div className="sheet-resists-title">Сопротивления</div>
              {(() => {
                const rs = Object.entries(stats.resists).filter(([, v]) => v) as [import('../combat/damage').DamageType, number][];
                if (rs.length === 0) return <div className="sheet-resists-none">нет особых</div>;
                return (
                  <ul className="sheet-resists-list">
                    {rs.map(([k, v]) => (
                      <li key={k}>
                        <span>{DTYPE_LABEL[k]}</span>
                        <span className={v >= 0 ? 'up' : 'down'}>{v > 0 ? '+' : ''}{v}%</span>
                      </li>
                    ))}
                  </ul>
                );
              })()}
            </div>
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

        {/* Future-section placeholder */}
        <div className="sheet-future">
          <span>Статусы · позже</span>
          <span>Достижения · позже</span>
        </div>
      </div>

      {/* Floating stat tooltip */}
      {hint && (
        <div className="stat-tooltip" style={{ left: tipLeft, top: tipTop }}>
          <div className="stat-tt-title">{hint.title}</div>
          <div className="stat-tt-body">{hint.body}</div>
        </div>
      )}
    </div>
  );
}
