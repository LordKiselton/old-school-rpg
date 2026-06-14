/** Quest journal — active / completed / failed quests grouped by status,
 *  with current objective and lore. */
import { useGame } from '../engine/state';
import { QUESTS, type QuestReward, type QuestStatus } from '../data/quests';
import { ITEMS } from '../data/items';
import { OverlayTabs } from './OverlayTabs';

const TYPE_LABEL: Record<string, string> = { main: 'Основной', side: 'Побочный' };

function rewardText(r?: QuestReward): string | null {
  if (!r) return null;
  const parts: string[] = [];
  if (r.gold) parts.push(`${r.gold} золота`);
  if (r.xp) parts.push(`${r.xp} опыта`);
  if (r.items) for (const it of r.items) parts.push(`${ITEMS[it.itemId].name}${it.count > 1 ? ` ×${it.count}` : ''}`);
  return parts.length ? parts.join(' · ') : null;
}

export function Journal() {
  const quests = useGame((s) => s.quests);
  const trackedQuestId = useGame((s) => s.trackedQuestId);
  const setTrackedQuest = useGame((s) => s.setTrackedQuest);
  const setOverlay = useGame((s) => s.setOverlay);

  const entries = Object.entries(quests)
    .map(([id, p]) => ({ def: QUESTS[id], p }))
    .filter((e) => e.def);

  const byStatus = (st: QuestStatus) => entries.filter((e) => e.p.status === st);
  const active = byStatus('active');
  const done = byStatus('completed');
  const failed = byStatus('failed');

  return (
    <div className="overlay-root" onClick={() => setOverlay(null)}>
      <div className="overlay-panel journal" onClick={(e) => e.stopPropagation()}>
        <OverlayTabs active="quests" />

        <div className="journal-body">
          {entries.length === 0 && (
            <div className="inventory-empty">Журнал пуст. Приключения ещё впереди.</div>
          )}

          {active.length > 0 && (
            <div className="journal-section">
              <div className="overlay-section-title">Активные</div>
              {active.map(({ def, p }) => {
                const reward = rewardText(def.reward);
                const tracked = trackedQuestId === def.id;
                return (
                  <div key={def.id} className={`quest-card quest-${def.type}${tracked ? ' tracked' : ''}`}>
                    <div className="quest-head">
                      <span className="quest-title">{def.title}</span>
                      <button
                        className={`quest-track-btn${tracked ? ' on' : ''}`}
                        onClick={() => setTrackedQuest(def.id)}
                        title={tracked ? 'Перестать отслеживать' : 'Отслеживать на экране'}
                      >
                        {tracked ? '★ Отслеживается' : '☆ Отслеживать'}
                      </button>
                      <span className="quest-type">{TYPE_LABEL[def.type] ?? def.type}</span>
                    </div>
                    <p className="quest-summary">{def.summary}</p>
                    <div className="quest-objective">
                      <span className="quest-obj-mark">▸</span>
                      {def.stages[p.stageIdx]?.objective}
                    </div>
                    {def.stages[p.stageIdx]?.lore && (
                      <p className="quest-lore">{def.stages[p.stageIdx].lore}</p>
                    )}
                    {reward && <div className="quest-reward">Награда: {reward}</div>}
                  </div>
                );
              })}
            </div>
          )}

          {done.length > 0 && (
            <div className="journal-section">
              <div className="overlay-section-title">Выполнено</div>
              {done.map(({ def }) => (
                <div key={def.id} className="quest-card quest-done">
                  <div className="quest-head">
                    <span className="quest-title">✓ {def.title}</span>
                    <span className="quest-type">{TYPE_LABEL[def.type] ?? def.type}</span>
                  </div>
                  {def.completionLore && <p className="quest-lore">{def.completionLore}</p>}
                </div>
              ))}
            </div>
          )}

          {failed.length > 0 && (
            <div className="journal-section">
              <div className="overlay-section-title">Провалено</div>
              {failed.map(({ def }) => (
                <div key={def.id} className="quest-card quest-failed">
                  <div className="quest-head">
                    <span className="quest-title">✗ {def.title}</span>
                    <span className="quest-type">{TYPE_LABEL[def.type] ?? def.type}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
