/**
 * Enemy Lab — pick foes in front slots, preview attack / ability / hit / crit,
 * and let heroes take turns (melee) like Spell Lab.
 */
import { useEffect, useMemo, useState } from 'react';
import { useGame } from '../engine/state';
import { playSfx } from '../engine/audio';
import { ENEMIES, type EnemyActionKind, type EnemyType } from '../data/enemies';

const ENEMY_TYPES = (Object.keys(ENEMIES) as EnemyType[]).sort((a, b) =>
  ENEMIES[a].name.localeCompare(ENEMIES[b].name, 'ru'),
);

function actionLabel(kind: EnemyActionKind, telegraph?: string): string {
  if (telegraph) return telegraph;
  return kind;
}

export function EnemyLabPanel() {
  const combat = useGame((s) => s.combat);
  const party = useGame((s) => s.party);
  const enemies = useGame((s) => s.enemies);
  const performHeroAction = useGame((s) => s.performHeroAction);
  const setLabCaster = useGame((s) => s.setLabCaster);
  const labSetFrontEnemy = useGame((s) => s.labSetFrontEnemy);
  const labEnemyAttack = useGame((s) => s.labEnemyAttack);
  const labEnemyAbility = useGame((s) => s.labEnemyAbility);
  const labStrikeEnemy = useGame((s) => s.labStrikeEnemy);
  const returnToMenu = useGame((s) => s.returnToMenu);

  const [selectedSlot, setSelectedSlot] = useState(0);
  const [abilityKind, setAbilityKind] = useState<EnemyActionKind | ''>('');

  const heroes = useMemo(
    () => (party ?? []).filter((c) => c.status === 'ok'),
    [party],
  );

  const slots = useMemo(() => {
    if (!combat) return [];
    return combat.frontSlots.map((sl, index) => {
      const foe = sl.enemyId ? enemies.find((e) => e.id === sl.enemyId) : undefined;
      return { index, slot: sl, foe: foe && foe.hp > 0 ? foe : null };
    });
  }, [combat, enemies]);

  const focusSlot = slots[selectedSlot] ?? slots.find((s) => s.foe) ?? slots[0];
  const selected = focusSlot?.foe ?? null;
  const selectedId = selected?.id ?? null;
  const selectedIndex = focusSlot?.index ?? 0;
  const selectedType = selected?.type;
  const specialActions = selectedType ? ENEMIES[selectedType].actions ?? [] : [];

  useEffect(() => {
    if (!selectedType) {
      setAbilityKind('');
      return;
    }
    const actions = ENEMIES[selectedType].actions ?? [];
    setAbilityKind(actions[0]?.kind ?? '');
  }, [selectedId, selectedType]);

  if (!combat?.labMode || combat.labKind !== 'enemy' || !party) return null;

  const activeRef = combat.turnOrder[combat.activeIdx];
  const activeHero = activeRef?.kind === 'hero'
    ? party.find((c) => c.id === activeRef.id)
    : null;
  const busy = !!combat.pending || !combat.awaitingHero;

  return (
    <div className="spell-lab enemy-lab">
      <div className="spell-lab-top">
        <div className="spell-lab-brand">
          <strong>Лаборатория противников</strong>
          <span>слоты · атака · способность · хит/крит</span>
        </div>
        <button
          type="button"
          className="spell-lab-exit"
          onClick={() => { playSfx('ui_click'); returnToMenu(); }}
        >
          В меню
        </button>
      </div>

      <div className="spell-lab-casters">
        {heroes.map((c) => (
          <button
            key={c.id}
            type="button"
            className={activeHero?.id === c.id ? 'is-on' : ''}
            disabled={busy}
            onClick={() => { playSfx('ui_click'); setLabCaster(c.id); }}
          >
            {c.name.replace('Тестовый ', '')}
          </button>
        ))}
        {busy ? <span className="spell-lab-busy">Действие…</span> : null}
      </div>

      <div className="enemy-lab-slots">
        {slots.map(({ index, foe }) => (
          <div
            key={index}
            className={`enemy-lab-slot${selectedIndex === index ? ' is-on' : ''}`}
          >
            <button
              type="button"
              className="enemy-lab-slot-pick"
              disabled={!foe || busy}
              onClick={() => {
                if (!foe) return;
                playSfx('ui_click');
                setSelectedSlot(index);
              }}
            >
              <span className="enemy-lab-slot-label">Слот {index + 1}</span>
              <span className="enemy-lab-slot-name">
                {foe ? ENEMIES[foe.type].name : 'пусто'}
              </span>
            </button>
            <label className="enemy-lab-type">
              <span className="is-muted">тип</span>
              <select
                value={foe?.type ?? ''}
                disabled={busy}
                onChange={(e) => {
                  const type = e.target.value as EnemyType;
                  if (!type || !ENEMIES[type]) return;
                  playSfx('ui_click');
                  setSelectedSlot(index);
                  labSetFrontEnemy(index, type);
                }}
              >
                {!foe ? <option value="">—</option> : null}
                {ENEMY_TYPES.map((t) => (
                  <option key={t} value={t}>{ENEMIES[t].name}</option>
                ))}
              </select>
            </label>
          </div>
        ))}
      </div>

      <div className="enemy-lab-actions">
        <button
          type="button"
          disabled={busy || !selectedId || !activeHero}
          onClick={() => {
            if (!selectedId) return;
            playSfx('ui_click');
            performHeroAction('attack', selectedId);
          }}
        >
          Герой бьёт
        </button>
        <button
          type="button"
          disabled={busy || !selectedId}
          onClick={() => {
            if (!selectedId) return;
            playSfx('ui_click');
            labEnemyAttack(selectedId);
          }}
        >
          Атака монстра
        </button>
        <label className="enemy-lab-ability">
          <span className="is-muted">спец</span>
          <select
            value={abilityKind}
            disabled={busy || !selected || specialActions.length === 0}
            onChange={(e) => {
              playSfx('ui_click');
              setAbilityKind(e.target.value as EnemyActionKind);
            }}
          >
            {specialActions.length === 0 ? (
              <option value="">—</option>
            ) : (
              specialActions.map((a) => (
                <option key={a.kind} value={a.kind}>
                  {actionLabel(a.kind, a.telegraph)}
                </option>
              ))
            )}
          </select>
          <button
            type="button"
            disabled={busy || !selectedId || !abilityKind}
            onClick={() => {
              if (!selectedId || !abilityKind) return;
              playSfx('ui_click');
              labEnemyAbility(selectedId, abilityKind);
            }}
          >
            Способность
          </button>
        </label>
        <button
          type="button"
          disabled={busy || !selectedId}
          onClick={() => {
            if (!selectedId) return;
            playSfx('ui_click');
            labStrikeEnemy(selectedId, false);
          }}
        >
          Хит
        </button>
        <button
          type="button"
          disabled={busy || !selectedId}
          onClick={() => {
            if (!selectedId) return;
            playSfx('ui_click');
            labStrikeEnemy(selectedId, true);
          }}
        >
          Крит
        </button>
      </div>

      {selected ? (
        <p className="enemy-lab-focus is-muted">
          Выбран: {ENEMIES[selected.type].name}
          {specialActions.length
            ? ` · ${specialActions.length} спец.`
            : ' · спец: нет'}
        </p>
      ) : (
        <p className="enemy-lab-focus is-muted">Выбери слот с врагом</p>
      )}
    </div>
  );
}
