/** Quest journal — active / completed / failed quests grouped by status,
 *  with current objective and lore. Rewards use the same haul row UI as victory. */
import { useGame } from '../engine/state';
import { QUESTS, type QuestReward, type QuestStatus } from '../data/quests';
import { ITEMS, RARITY_COLOR } from '../data/items';
import { OverlayTabs } from './OverlayTabs';
import { ItemIcon, XpIcon } from './ItemIcon';
import { ItemTooltip } from './ItemTooltip';
import { useItemHoverTip } from './useItemHoverTip';

const TYPE_LABEL: Record<string, string> = { main: 'Основной', side: 'Побочный' };

function QuestRewardHaul({
  reward,
  tipHandlers,
}: {
  reward: QuestReward;
  tipHandlers: ReturnType<typeof useItemHoverTip>['tipHandlers'];
}) {
  return (
    <div className="quest-reward-block">
      <div className="quest-reward-label">Награда</div>
      <ul className="haul-list quest-reward-list">
        {reward.xp != null && reward.xp > 0 && (
          <li>
            <XpIcon size={40} />
            <span className="haul-name">Опыт</span>
            <span className="haul-count">+{reward.xp} XP</span>
          </li>
        )}
        {reward.gold != null && reward.gold > 0 && (
          <li {...tipHandlers('gold')}>
            <ItemIcon item={ITEMS.gold} size={40} />
            <span className="haul-name">Золото</span>
            <span className="haul-count">+{reward.gold}</span>
          </li>
        )}
        {reward.items?.map((it) => {
          const def = ITEMS[it.itemId];
          return (
            <li key={it.itemId} {...tipHandlers(it.itemId)}>
              <ItemIcon item={def} size={40} />
              <span
                className="haul-name"
                style={{ color: RARITY_COLOR[def.rarity ?? 'common'] }}
              >
                {def.name}
              </span>
              <span className="haul-count">×{it.count}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function hasReward(r?: QuestReward): r is QuestReward {
  if (!r) return false;
  return !!(r.gold || r.xp || (r.items && r.items.length > 0));
}

export function Journal() {
  const quests = useGame((s) => s.quests);
  const trackedQuestId = useGame((s) => s.trackedQuestId);
  const setTrackedQuest = useGame((s) => s.setTrackedQuest);
  const setOverlay = useGame((s) => s.setOverlay);
  const tip = useItemHoverTip();

  const entries = Object.entries(quests)
    .map(([id, p]) => ({ def: QUESTS[id], p }))
    .filter((e) => e.def);

  const byStatus = (st: QuestStatus) => entries.filter((e) => e.p.status === st);
  const active = byStatus('active');
  const done = byStatus('completed');
  const failed = byStatus('failed');

  return (
    <div className="overlay-root" onClick={() => setOverlay(null)}>
      <div
        className="overlay-panel journal"
        onClick={(e) => e.stopPropagation()}
        onMouseMove={tip.onMouseMove}
      >
        <OverlayTabs active="quests" />

        <div className="journal-body" onMouseLeave={() => tip.setHoverId(null)}>
          {entries.length === 0 && (
            <div className="inventory-empty">Журнал пуст. Приключения ещё впереди.</div>
          )}

          {active.length > 0 && (
            <div className="journal-section">
              <div className="overlay-section-title">Активные</div>
              {active.map(({ def, p }) => {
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
                    {hasReward(def.reward) && (
                      <QuestRewardHaul reward={def.reward} tipHandlers={tip.tipHandlers} />
                    )}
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
                  {hasReward(def.reward) && (
                    <QuestRewardHaul reward={def.reward} tipHandlers={tip.tipHandlers} />
                  )}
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

        {tip.hoverId && ITEMS[tip.hoverId] && (
          <ItemTooltip item={ITEMS[tip.hoverId]} mouse={tip.mouse} />
        )}
      </div>
    </div>
  );
}
