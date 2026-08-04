/** Chest (and similar) loot modal — same haul UI as victory. */
import { useGame } from '../engine/state';
import { playSfx } from '../engine/audio';
import { HaulList } from './HaulList';
import { usePresence, OVERLAY_EXIT_MS } from './usePresence';

export function LootHaulModal() {
  const liveHaul = useGame((s) => s.lootHaul);
  const { shown: haul, phase } = usePresence(liveHaul, OVERLAY_EXIT_MS);
  const clearLootHaul = useGame((s) => s.clearLootHaul);
  const scene = useGame((s) => s.scene);

  if (scene !== 'dungeon' || !haul) return null;

  return (
    <div className={`overlay-root ${phase}`}>
      <div className="haul-modal" onClick={(e) => e.stopPropagation()}>
        <h2>Найдено</h2>
        <div className="combat-haul">
          <HaulList gold={haul.gold} items={haul.items} />
        </div>
        <button
          type="button"
          onClick={() => {
            playSfx('ui_click');
            clearLootHaul();
          }}
        >
          Забрать
        </button>
      </div>
    </div>
  );
}
