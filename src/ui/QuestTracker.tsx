/** Compact tracked-quest readout, top-left on the adventure screen: just the
 *  title and the current objective. Click opens the full journal. */
import { useGame } from '../engine/state';
import { QUESTS } from '../data/quests';

export function QuestTracker() {
  const trackedQuestId = useGame((s) => s.trackedQuestId);
  const quests = useGame((s) => s.quests);
  const setOverlay = useGame((s) => s.setOverlay);

  if (!trackedQuestId) return null;
  const def = QUESTS[trackedQuestId];
  const prog = quests[trackedQuestId];
  if (!def || !prog || prog.status !== 'active') return null;

  return (
    <button className="quest-tracker" onClick={() => setOverlay('quests')} title="Открыть журнал (J)">
      <div className="quest-tracker-title">❖ {def.title}</div>
      <div className="quest-tracker-obj">{def.stages[prog.stageIdx]?.objective}</div>
    </button>
  );
}
