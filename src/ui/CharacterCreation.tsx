import { useState } from 'react';
import { ATTRIBUTE_LABEL, CLASSES, type Attribute, type ClassDef, type ClassId } from '../data/classes';
import { CLASS_STAT_PRESETS } from '../data/class-stat-presets';
import { ATTRIBUTE_HINTS } from '../data/attribute-hints';
import {
  defaultPortraitId,
  normalizePortraitId,
  portraitOptions,
} from '../data/hero-portraits';
import {
  makeCharacter,
  withStarterGear,
  STARTER_PARTY_ITEMS,
  type Attributes,
  type Character,
  type Gender,
} from '../party/character';
import { randomName } from '../data/names';
import { Portrait, PORTRAIT_SIZE_PARTY } from '../party/portraits';
import { useGame } from '../engine/state';
import { playSfx, playUiHoverSfx } from '../engine/audio';
import { buildMap } from '../world/maps';
import { useMenuFlow } from './menu-flow';
import { ClassSkillIcon } from './SkillIcon';

const CLASS_LIST: ClassId[] = ['knight', 'mage', 'rogue', 'cleric'];
const ATTR_LIST: Attribute[] = ['str', 'int', 'dex', 'con', 'faith'];
const ROSTER_PORTRAIT = 44;
const PICKER_PORTRAIT = 52;
const PARTY_SIZE = 4;

interface Draft {
  classId: ClassId;
  gender: Gender;
  portraitId: number;
  name: string;
  attributes: Attributes;
}

interface TooltipData {
  title: string;
  body: string;
  extra?: string;
}

const PB_BASE = 10;
const PB_POINTS = 6;
const PB_MIN = 8;
const PB_MAX = 16;

function freshDraft(): Draft {
  const gender: Gender = Math.random() < 0.5 ? 'm' : 'f';
  const classId: ClassId = 'knight';
  return {
    classId,
    gender,
    portraitId: defaultPortraitId(classId, gender),
    name: randomName(gender),
    attributes: { str: PB_BASE, int: PB_BASE, dex: PB_BASE, con: PB_BASE, faith: PB_BASE },
  };
}

function draftFromCharacter(c: Character): Draft {
  return {
    classId: c.classId,
    gender: c.gender,
    portraitId: normalizePortraitId(c.classId, c.gender, c.portraitId),
    name: c.name,
    attributes: { ...c.attributes },
  };
}

function characterFromDraft(draft: Draft, existing?: Character | null): Character {
  const c = makeCharacter(draft);
  if (existing) return { ...c, id: existing.id };
  return c;
}

function firstOpenSlot(party: (Character | null)[]): number {
  const i = party.findIndex((p) => p === null);
  return i === -1 ? PARTY_SIZE : i;
}

function classTooltip(c: ClassDef): TooltipData {
  return {
    title: c.name,
    body: c.hint,
    extra: `${c.skill.name} — ${c.skill.description}`,
  };
}

export function CharacterCreation() {
  const { enterGame } = useMenuFlow();
  const [party, setParty] = useState<(Character | null)[]>(() => Array(PARTY_SIZE).fill(null));
  const [activeSlot, setActiveSlot] = useState(0);
  const [draft, setDraft] = useState<Draft>(freshDraft);
  const [tooltip, setTooltip] = useState<TooltipData | null>(null);
  const [mouse, setMouse] = useState({ x: 0, y: 0 });
  const [portraitFade, setPortraitFade] = useState(0);

  const cls = CLASSES[draft.classId];
  const filledCount = party.filter(Boolean).length;
  const allFilled = filledCount === PARTY_SIZE;
  const openSlot = firstOpenSlot(party);
  const isEditingExisting = party[activeSlot] !== null;

  const hpMax = Math.max(1, Math.floor(cls.baseHp + cls.hpPerCon * draft.attributes.con));
  const manaMax = Math.max(0, Math.floor(cls.baseMana + cls.manaPerCast * draft.attributes[cls.castStat]));

  const remainingPoints =
    PB_POINTS - ATTR_LIST.reduce((s, a) => s + (draft.attributes[a] - PB_BASE), 0);
  const pointsUnspent = remainingPoints > 0;

  const selectClass = (cid: ClassId) => {
    playSfx('ui_click');
    if (cid !== draft.classId) setPortraitFade((n) => n + 1);
    setDraft({
      ...draft,
      classId: cid,
      portraitId: normalizePortraitId(cid, draft.gender, draft.portraitId),
    });
  };

  const applyPreset = () => {
    playSfx('ui_click');
    setDraft({ ...draft, attributes: { ...CLASS_STAT_PRESETS[draft.classId] } });
  };

  const bumpAttr = (a: Attribute, delta: number) => {
    const v = draft.attributes[a] + delta;
    if (v < PB_MIN || v > PB_MAX) return;
    if (delta > 0 && remainingPoints <= 0) return;
    playSfx('ui_click');
    setDraft({ ...draft, attributes: { ...draft.attributes, [a]: v } });
  };

  const commitDraft = (slot: number, d: Draft) => {
    setParty((prev) => {
      const next = [...prev];
      next[slot] = characterFromDraft(d, prev[slot]);
      return next;
    });
  };

  const selectSlot = (n: number) => {
    if (n > openSlot) return;
    if (n === activeSlot) return;
    playSfx('ui_click');

    if (party[activeSlot] !== null) {
      commitDraft(activeSlot, draft);
    }

    setActiveSlot(n);
    setDraft(party[n] ? draftFromCharacter(party[n]!) : freshDraft());
  };

  const startGame = (heroes: Character[]) => {
    enterGame(() => {
      const game = useGame.getState();
      game.init(buildMap('m1-entry'));
      game.setParty(heroes.map(withStarterGear));
      game.addItems(STARTER_PARTY_ITEMS.map((s) => ({ ...s })), { silent: true });
      game.setScene('dungeon');
      game.playCutscene('intro');
    });
  };

  const confirm = () => {
    if (pointsUnspent) return;
    playSfx('ui_click');
    const wasNew = party[activeSlot] === null;
    const updated = [...party];
    updated[activeSlot] = characterFromDraft(draft, party[activeSlot]);
    setParty(updated);

    if (updated.every(Boolean)) {
      startGame(updated as Character[]);
      return;
    }

    if (wasNew) {
      const nextSlot = firstOpenSlot(updated);
      setActiveSlot(nextSlot);
      setDraft(freshDraft());
    }
  };

  const TIP_W = 280;
  const tipLeft = Math.min(mouse.x + 16, window.innerWidth - TIP_W - 12);
  const tipTop = Math.min(Math.max(mouse.y - 12, 12), window.innerHeight - 180);

  const confirmLabel = allFilled
    ? 'В путь →'
    : isEditingExisting
      ? `Сохранить ${draft.name.trim() || 'героя'}`
      : `Принять героя ${activeSlot + 1}`;

  const showTip = (t: TooltipData, key?: string) => {
    setTooltip(t);
    playUiHoverSfx(key ?? `tip:${t.title}`);
  };
  const hideTip = () => setTooltip(null);

  const onBack = () => {
    playSfx('ui_click');
    useGame.getState().setScene('start');
  };

  return (
    <div className="creation-chrome">
      <div className="creation-shell">
        <button type="button" className="ui-back-link" onClick={onBack}>
          ← Назад в меню
        </button>

        <div
          className="creation-panel"
          onMouseMove={(e) => setMouse({ x: e.clientX, y: e.clientY })}
        >
        <header className="creation-panel-head">
          <h2>Создание партии</h2>
          <span className="creation-hero-count">герой {activeSlot + 1} / {PARTY_SIZE}</span>
          <div className="creation-roster" aria-label="Состав партии">
            {party.map((m, n) => {
              const isActive = n === activeSlot;
              const isLocked = n > openSlot;
              const showDraft = isActive;
              const portraitClass = showDraft ? draft.classId : m?.classId ?? draft.classId;
              const portraitGender = showDraft ? draft.gender : m?.gender ?? draft.gender;
              const portraitId = showDraft ? draft.portraitId : m?.portraitId ?? 0;

              return (
                <button
                  key={n}
                  type="button"
                  className={`roster-slot ${isActive ? 'cur' : ''} ${m ? 'filled' : ''} ${isLocked ? 'locked' : ''}`}
                  onClick={() => selectSlot(n)}
                  disabled={isLocked}
                  title={
                    isLocked ? 'Сначала создай предыдущего'
                      : m ? `${m.name} · ${CLASSES[m.classId].name}`
                      : isActive ? 'Создаётся'
                      : `Слот ${n + 1}`
                  }
                >
                  {(m || isActive) ? (
                    <Portrait classId={portraitClass} gender={portraitGender} portraitId={portraitId} size={ROSTER_PORTRAIT} />
                  ) : (
                    <span className="roster-empty">{n + 1}</span>
                  )}
                </button>
              );
            })}
          </div>
        </header>

        <div className="creation-panel-body">
          <aside className="creation-identity">
            <div className="creation-identity-top">
              <div
                key={portraitFade}
                className="creation-portrait-frame"
                style={{
                  borderColor: cls.color,
                  boxShadow: `0 0 16px ${cls.color}33`,
                }}
              >
                <Portrait
                  classId={draft.classId}
                  gender={draft.gender}
                  portraitId={draft.portraitId}
                  size={PORTRAIT_SIZE_PARTY}
                />
              </div>
              <div className="identity-vitals">
                HP <b>{hpMax}</b>
                {manaMax > 0 && <> · MP <b>{manaMax}</b></>}
              </div>
            </div>
            <div className="identity-name">{draft.name.trim() || '…'}</div>
            <div className="identity-class">
              <ClassSkillIcon classId={cls.id} size={28} />
              {cls.name}
            </div>
          </aside>

          <div className="creation-form">
            <section className="creation-section">
              <div className="overlay-section-title">Класс</div>
              <div className="class-cards">
                {CLASS_LIST.map((cid) => {
                  const c = CLASSES[cid];
                  return (
                    <button
                      key={cid}
                      type="button"
                      className={`class-card ${cid === draft.classId ? 'on' : ''}`}
                      onClick={() => selectClass(cid)}
                      onMouseEnter={() => showTip(classTooltip(c))}
                      onMouseLeave={hideTip}
                    >
                      <ClassSkillIcon classId={cid} size={40} />
                      <span className="class-card-name">{c.name}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="creation-section">
              <div className="overlay-section-title">Внешность</div>
              <div className="appearance-toolbar">
                <div className="picker gender-picker">
                  {(['m', 'f'] as const).map((g) => (
                    <button
                      key={g}
                      type="button"
                      className={`btn ${g === draft.gender ? 'on' : ''}`}
                      onClick={() => {
                        playSfx('ui_click');
                        setDraft({
                          ...draft,
                          gender: g,
                          name: randomName(g),
                          portraitId: normalizePortraitId(draft.classId, g, draft.portraitId),
                        });
                      }}
                    >
                      {g === 'm' ? '♂' : '♀'}
                    </button>
                  ))}
                </div>
                <div className="name-row creation-name-row">
                  <input
                    type="text"
                    value={draft.name}
                    onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                    maxLength={20}
                    placeholder="Имя"
                    aria-label="Имя героя"
                  />
                  <button
                    type="button"
                    className="btn small"
                    onClick={() => {
                      playSfx('ui_click');
                      setDraft({ ...draft, name: randomName(draft.gender) });
                    }}
                    title="Случайное имя"
                  >
                    ⟳
                  </button>
                </div>
              </div>
              <div className="appearance-portraits">
                {portraitOptions(draft.classId, draft.gender).map((fileId) => (
                  <button
                    key={fileId}
                    type="button"
                    className={`portrait-btn ${fileId === draft.portraitId ? 'on' : ''}`}
                    onClick={() => {
                      playSfx('ui_click');
                      setDraft({ ...draft, portraitId: fileId });
                    }}
                    aria-label={`Портрет ${fileId + 1}`}
                  >
                    <Portrait classId={draft.classId} gender={draft.gender} portraitId={fileId} size={PICKER_PORTRAIT} />
                  </button>
                ))}
              </div>
            </section>

            <section className={`creation-section creation-section-stats ${pointsUnspent ? 'stats-unspent' : ''}`}>
              <div className="creation-section-head">
                <div className="overlay-section-title">Характеристики</div>
                <div className="stats-toolbar">
                  <button
                    type="button"
                    className="btn small preset-btn"
                    onClick={applyPreset}
                    title={`Стандартное распределение для ${cls.name}`}
                  >
                    Рекомендуемые
                  </button>
                  <span className={`points-left ${remainingPoints === 0 ? 'done' : 'warn'}`}>
                    Осталось: {remainingPoints}
                  </span>
                </div>
              </div>
              <div className="creation-points-slot" aria-live="polite">
                <p
                  className={`creation-points-warn ${pointsUnspent ? 'on' : ''}`}
                  aria-hidden={!pointsUnspent}
                >
                  {pointsUnspent
                    ? `Распредели ${remainingPoints} ${remainingPoints === 1 ? 'очко' : remainingPoints < 5 ? 'очка' : 'очков'} — или нажми «Рекомендуемые»`
                    : '\u00a0'}
                </p>
              </div>
              <ul className="stat-rows creation-stats">
                {ATTR_LIST.map((a) => {
                  const v = draft.attributes[a];
                  const h = ATTRIBUTE_HINTS[a];
                  return (
                    <li key={a}>
                      <span
                        className={`stat-name hint-row ${a === cls.primaryAttr ? 'primary' : ''}`}
                        onMouseEnter={() => showTip(h, `attr:${a}`)}
                        onMouseLeave={hideTip}
                      >
                        {ATTRIBUTE_LABEL[a]}
                        {a === cls.primaryAttr && <span className="primary-tag"> ★</span>}
                      </span>
                      <div className="stat-controls">
                        <button type="button" className="pb-btn" disabled={v <= PB_MIN} onClick={() => bumpAttr(a, -1)}>−</button>
                        <span className={`stat-val ${a === cls.primaryAttr ? 'primary' : ''}`}>{v}</span>
                        <button type="button" className="pb-btn" disabled={remainingPoints <= 0 || v >= PB_MAX} onClick={() => bumpAttr(a, +1)}>+</button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          </div>
        </div>

        <footer className="creation-panel-foot">
          <div className="creation-foot-warn-slot" aria-live="polite">
            <p className={`creation-foot-warn ${pointsUnspent ? 'on' : ''}`} aria-hidden={!pointsUnspent}>
              {pointsUnspent ? 'Сначала распредели все очки характеристик' : '\u00a0'}
            </p>
          </div>
          <button
            type="button"
            className="confirm"
            onClick={confirm}
            disabled={pointsUnspent}
            title={pointsUnspent ? `Осталось ${remainingPoints} очк.` : undefined}
          >
            {confirmLabel}
          </button>
        </footer>
        </div>
      </div>

      {tooltip && (
        <div className="stat-tooltip" style={{ left: tipLeft, top: tipTop }}>
          <div className="stat-tt-title">{tooltip.title}</div>
          <div className="stat-tt-body">{tooltip.body}</div>
          {tooltip.extra && <div className="stat-tt-extra">{tooltip.extra}</div>}
        </div>
      )}
    </div>
  );
}
