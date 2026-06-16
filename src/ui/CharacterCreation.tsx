import { useState } from 'react';
import { ATTRIBUTE_LABEL, CLASSES, type Attribute, type ClassId } from '../data/classes';
import {
  makeCharacter,
  withStarterGear,
  STARTER_PARTY_ITEMS,
  type Attributes,
  type Character,
  type Gender,
} from '../party/character';
import { randomName } from '../data/names';
import { Portrait } from '../party/portraits';
import { useGame } from '../engine/state';
import { buildMap } from '../world/maps';

const CLASS_LIST: ClassId[] = ['knight', 'mage', 'rogue', 'cleric'];
const ATTR_LIST: Attribute[] = ['str', 'int', 'dex', 'con', 'faith'];
const PORTRAIT_COUNT = 4;

interface Draft {
  classId: ClassId;
  gender: Gender;
  portraitId: number;
  name: string;
  attributes: Attributes;
}

// Point-buy: every characteristic starts at 10; spend POINT_BUY_POINTS to
// raise (cap 16) — or drop below 10 (floor 8) to free points up.
const PB_BASE = 10;
const PB_POINTS = 6;
const PB_MIN = 8;
const PB_MAX = 16;

function freshDraft(): Draft {
  const gender: Gender = Math.random() < 0.5 ? 'm' : 'f';
  return {
    classId: 'knight',
    gender,
    portraitId: 0,
    name: randomName(gender),
    attributes: { str: PB_BASE, int: PB_BASE, dex: PB_BASE, con: PB_BASE, faith: PB_BASE },
  };
}

export function CharacterCreation() {
  const [members, setMembers] = useState<Character[]>([]);
  const [draft, setDraft] = useState<Draft>(freshDraft);

  const cls = CLASSES[draft.classId];
  const hpMax = Math.max(1, Math.floor(cls.baseHp + cls.hpPerCon * draft.attributes.con));
  const manaMax = Math.max(0, Math.floor(cls.baseMana + cls.manaPerCast * draft.attributes[cls.castStat]));

  const remainingPoints =
    PB_POINTS - ATTR_LIST.reduce((s, a) => s + (draft.attributes[a] - PB_BASE), 0);
  const bumpAttr = (a: Attribute, delta: number) => {
    const v = draft.attributes[a] + delta;
    if (v < PB_MIN || v > PB_MAX) return;
    if (delta > 0 && remainingPoints <= 0) return;
    setDraft({ ...draft, attributes: { ...draft.attributes, [a]: v } });
  };

  const confirm = () => {
    const c = makeCharacter(draft);
    const next = [...members, c];
    if (next.length === 4) {
      const game = useGame.getState();
      game.init(buildMap('m1-dungeon'));
      // Equip each hero with their class starting kit, then hand the party
      // its shared starting supplies (rations/potions). init() wiped the
      // inventory, so addItems must run after it.
      game.setParty(next.map(withStarterGear));
      game.addItems(STARTER_PARTY_ITEMS.map((s) => ({ ...s })));
      game.setScene('dungeon');
      game.playCutscene('intro'); // intro plays over the freshly-loaded dungeon
    } else {
      setMembers(next);
      setDraft(freshDraft());
    }
  };

  const idx = members.length;

  return (
    <div className="creation">
      <header className="creation-header">
        <h2>Создание партии — герой {idx + 1} из 4</h2>
        <div className="creation-progress">
          {[0, 1, 2, 3].map((n) => (
            <span key={n} className={n < idx ? 'on' : n === idx ? 'cur' : 'off'}>●</span>
          ))}
        </div>
      </header>

      <div className="creation-grid">
        <section className="block">
          <h3>Класс</h3>
          <div className="picker">
            {CLASS_LIST.map((cid) => {
              const c = CLASSES[cid];
              return (
                <button
                  key={cid}
                  className={`btn ${cid === draft.classId ? 'on' : ''}`}
                  onClick={() => setDraft({ ...draft, classId: cid })}
                >
                  <span className="glyph" style={{ color: c.color }}>{c.glyph}</span>
                  {c.name}
                </button>
              );
            })}
          </div>
          <p className="hint">{cls.hint}</p>
          <p className="skill"><b>{cls.skill.name}.</b> {cls.skill.description}</p>
        </section>

        <section className="block stats">
          <h3>Характеристики · осталось очков: {remainingPoints}</h3>
          <ul>
            {ATTR_LIST.map((a) => {
              const v = draft.attributes[a];
              return (
                <li key={a}>
                  <span className="stat-name">{ATTRIBUTE_LABEL[a]}</span>
                  <button className="pb-btn" disabled={v <= PB_MIN} onClick={() => bumpAttr(a, -1)}>−</button>
                  <span className={`stat-val ${a === cls.primaryAttr ? 'primary' : ''}`}>{v}</span>
                  <button className="pb-btn" disabled={remainingPoints <= 0 || v >= PB_MAX} onClick={() => bumpAttr(a, +1)}>+</button>
                </li>
              );
            })}
          </ul>
          <p className="derived">
            HP: <b>{hpMax}</b>
            {manaMax > 0 ? <> · Мана: <b>{manaMax}</b></> : null}
          </p>
        </section>

        <section className="block">
          <h3>Пол и имя</h3>
          <div className="picker">
            {(['m', 'f'] as const).map((g) => (
              <button
                key={g}
                className={`btn ${g === draft.gender ? 'on' : ''}`}
                onClick={() => setDraft({ ...draft, gender: g, name: randomName(g) })}
              >
                {g === 'm' ? 'Мужчина' : 'Женщина'}
              </button>
            ))}
          </div>
          <div className="name-row">
            <input
              type="text"
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              maxLength={20}
            />
            <button
              className="btn small"
              onClick={() => setDraft({ ...draft, name: randomName(draft.gender) })}
            >
              ⟳ случайное
            </button>
          </div>
        </section>

        <section className="block">
          <h3>Портрет</h3>
          <div className="picker">
            {Array.from({ length: PORTRAIT_COUNT }, (_, n) => (
              <button
                key={n}
                className={`portrait-btn ${n === draft.portraitId ? 'on' : ''}`}
                onClick={() => setDraft({ ...draft, portraitId: n })}
                aria-label={`Портрет ${n + 1}`}
              >
                <Portrait classId={draft.classId} gender={draft.gender} portraitId={n} size={56} />
              </button>
            ))}
          </div>
          <p className="hint">Плейсхолдеры — заменим на пиксель-арт по мере генерации.</p>
        </section>

        <section className="block ready">
          <h3>Партия</h3>
          {members.length === 0 ? (
            <p className="hint">Пока никого. Создай первого героя.</p>
          ) : (
            <div className="party-so-far">
              {members.map((m) => (
                <div key={m.id} className="member-mini">
                  <Portrait classId={m.classId} gender={m.gender} portraitId={m.portraitId} size={36} />
                  <span>{m.name}</span>
                  <span className="cls">{CLASSES[m.classId].name}</span>
                </div>
              ))}
            </div>
          )}
          <button className="confirm" onClick={confirm}>
            {members.length === 3 ? 'В путь →' : 'Принять и продолжить'}
          </button>
        </section>
      </div>
    </div>
  );
}
