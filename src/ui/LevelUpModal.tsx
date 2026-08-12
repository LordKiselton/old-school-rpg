/**
 * Level-up celebration + free-point spend — one panel for the whole party.
 * Shown after victory closes (or when quest XP promotes someone in the dungeon).
 * No free points → celebration only (deltas). With points → spend grid per hero.
 * Enter/exit uses the same overlay-root pop as doors, haul, inventory.
 */
import { useEffect, useRef, useCallback } from 'react';
import { useGame } from '../engine/state';
import type { LevelUpDiff } from '../combat/types';
import { playSfx } from '../engine/audio';
import { runLevelUpSound } from '../engine/audio-flow';
import { CLASSES, ATTRIBUTE_LABEL, type Attribute } from '../data/classes';
import { STAT_HARD_CAP } from '../party/character';
import { Portrait } from '../party/portraits';
import { usePresence, OVERLAY_EXIT_MS } from './usePresence';
import { useEnterConfirm } from './useEnterConfirm';

const ATTR_ORDER: Attribute[] = ['str', 'dex', 'con', 'int', 'faith'];

type DeltaChip = { key: string; label: string; value: string };
type LevelUpRow = { diff: LevelUpDiff | null; heroId: string };

function buildDeltaChips(diff: LevelUpDiff | null, classId: string): DeltaChip[] {
  const chips: DeltaChip[] = [];
  const deltas = diff?.attrDeltas ?? {};
  for (const a of ATTR_ORDER) {
    const n = deltas[a];
    if (n) chips.push({ key: a, label: ATTRIBUTE_LABEL[a], value: `+${n}` });
  }
  if (diff && diff.hpMaxDelta > 0) {
    chips.push({ key: 'hp', label: 'Макс. HP', value: `+${diff.hpMaxDelta}` });
  }
  if (diff && diff.manaMaxDelta > 0) {
    chips.push({ key: 'mana', label: 'Макс. мана', value: `+${diff.manaMaxDelta}` });
  }
  if (chips.length === 0) {
    const cls = CLASSES[classId as keyof typeof CLASSES];
    if (cls) {
      chips.push({
        key: 'auto',
        label: `Авторост: ${ATTRIBUTE_LABEL[cls.primaryAttr]}, ${ATTRIBUTE_LABEL[cls.secondaryAttr]}`,
        value: '',
      });
    }
  }
  return chips;
}

function buildRows(
  offer: LevelUpDiff[] | null | undefined,
  pendingIds: string[],
): LevelUpRow[] {
  const rows: LevelUpRow[] = [];
  const seen = new Set<string>();
  for (const d of offer ?? []) {
    rows.push({ diff: d, heroId: d.heroId });
    seen.add(d.heroId);
  }
  for (const id of pendingIds) {
    if (seen.has(id)) continue;
    rows.push({ diff: null, heroId: id });
  }
  return rows;
}

export function LevelUpModal() {
  const party = useGame((s) => s.party);
  const scene = useGame((s) => s.scene);
  const overlay = useGame((s) => s.overlay);
  const lootHaul = useGame((s) => s.lootHaul);
  const chestOpeningId = useGame((s) => s.chestOpeningId);
  const offer = useGame((s) => s.pendingLevelUpOffer);
  const spend = useGame((s) => s.spendCharacteristicPoint);
  const dismiss = useGame((s) => s.dismissLevelUpOffer);

  const pendingHeroes = (party ?? []).filter((c) => c.pendingPoints > 0 && c.status !== 'dead');
  const pendingIds = pendingHeroes.map((c) => c.id);
  const hasContent = !!offer?.length || pendingIds.length > 0;
  const want =
    scene === 'dungeon'
    && !overlay
    && !lootHaul
    && !chestOpeningId
    && hasContent;

  // Keep a stable token in usePresence (string/null). Snapshot rows so dismiss
  // can clear the store without unmounting mid pop-out.
  const rowsSnap = useRef<LevelUpRow[]>([]);
  if (want) {
    const next = buildRows(offer, pendingIds);
    if (next.length > 0) rowsSnap.current = next;
  }

  const { shown, phase } = usePresence(want ? 'levelup' : null, OVERLAY_EXIT_MS);

  const levelUpSoundKey = useRef<string | null>(null);
  useEffect(() => {
    if (!want) {
      levelUpSoundKey.current = null;
      return;
    }
    if (phase !== 'in') return;
    const sig = (offer ?? [])
      .map((d) => `${d.heroId}:${d.fromLevel}->${d.toLevel}`)
      .sort()
      .join(';') || pendingIds.join(';');
    if (!sig || levelUpSoundKey.current === sig) return;
    levelUpSoundKey.current = sig;
    void runLevelUpSound();
  }, [want, phase, offer, pendingIds]);

  const allSpent = pendingHeroes.length === 0;
  const needsSpend = pendingHeroes.length > 0;

  const onContinue = useCallback(() => {
    if (pendingHeroes.length > 0) return;
    playSfx('ui_click');
    dismiss();
  }, [pendingHeroes.length, dismiss]);

  useEnterConfirm(onContinue, !!shown && allSpent && !!party);

  if (!shown || !party) return null;

  const rows = rowsSnap.current;
  if (rows.length === 0) return null;

  return (
    <div className={`overlay-root ${phase}`}>
      <div
        className={`levelup-panel${needsSpend ? ' levelup-panel--spend' : ' levelup-panel--celebrate'}`}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="levelup-title">Повышение уровня</h2>
        <div className="levelup-sub">
          {needsSpend
            ? 'Распределите свободные очки характеристик'
            : 'Герои стали сильнее'}
        </div>

        <div className="levelup-heroes">
          {rows.map(({ diff, heroId }) => {
            const c = party.find((h) => h.id === heroId);
            if (!c) return null;
            const fromLvl = diff?.fromLevel ?? c.level;
            const toLvl = diff?.toLevel ?? c.level;
            const deltas = diff?.attrDeltas ?? {};
            const chips = buildDeltaChips(diff, c.classId);
            const canAllocate = c.pendingPoints > 0;

            return (
              <div
                key={heroId}
                className={`levelup-hero${canAllocate ? ' levelup-hero--spend' : ' levelup-hero--delta'}`}
              >
                <div className="levelup-hero-top">
                  <Portrait
                    classId={c.classId}
                    gender={c.gender}
                    portraitId={c.portraitId}
                    size={needsSpend ? 64 : 72}
                  />
                  <div className="levelup-hero-meta">
                    <div className="levelup-hero-head">
                      <span className="levelup-hero-name">{c.name}</span>
                      <span className="levelup-hero-lvl">
                        {fromLvl !== toLvl ? `ур. ${fromLvl} → ${toLvl}` : `ур. ${c.level}`}
                      </span>
                      {canAllocate && (
                        <span className="levelup-points">
                          очки: {c.pendingPoints}
                        </span>
                      )}
                    </div>
                    <ul className="levelup-deltas" aria-label="Улучшения">
                      {chips.map((chip) => (
                        <li
                          key={chip.key}
                          className={`levelup-chip${chip.value ? '' : ' levelup-chip--hint'}`}
                        >
                          <span className="levelup-chip-label">{chip.label}</span>
                          {chip.value ? (
                            <span className="levelup-chip-val">{chip.value}</span>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {canAllocate && (
                  <ul className="levelup-attrs">
                    {ATTR_ORDER.map((a) => {
                      const v = c.attributes[a];
                      const capped = v >= STAT_HARD_CAP;
                      const canSpend = c.pendingPoints > 0 && !capped;
                      const gained = deltas[a] ?? 0;
                      return (
                        <li key={a}>
                          <span className="la-name">
                            {ATTRIBUTE_LABEL[a]}
                            {gained > 0 && <span className="la-gain"> +{gained}</span>}
                          </span>
                          <span className="la-val">{v}</span>
                          <button
                            type="button"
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
                )}
              </div>
            );
          })}
        </div>

        <div className="levelup-foot">
          {needsSpend
            ? 'Потратьте все очки, чтобы продолжить.'
            : 'Можно возвращаться к исследованию.'}
        </div>
        <button
          type="button"
          className="levelup-continue"
          disabled={!allSpent}
          onClick={onContinue}
        >
          Продолжить
        </button>
      </div>
    </div>
  );
}
