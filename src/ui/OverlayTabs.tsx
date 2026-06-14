import { useGame, type Overlay } from '../engine/state';

/**
 * Shared header for the per-hero overlays. Switching between Inventory and
 * Character Sheet should feel like one window with two tabs, not two
 * separate dialogs — both keep the same hero context (`activeHeroIdx` is
 * lifted to the global store).
 */
export function OverlayTabs({ active }: { active: Overlay }) {
  const setOverlay = useGame((s) => s.setOverlay);
  const tab = (key: Overlay, label: string) => (
    <button
      type="button"
      className={`overlay-tab${active === key ? ' on' : ''}`}
      onClick={() => setOverlay(key)}
    >
      {label}
    </button>
  );
  return (
    <div className="overlay-header overlay-tabs">
      <div className="overlay-tab-row">
        {tab('inventory', 'Инвентарь')}
        {tab('character', 'Лист персонажа')}
        {tab('spells', 'Заклинания')}
        {tab('quests', 'Журнал')}
        {tab('map', 'Карта')}
      </div>
      <span className="overlay-hint">[I]/[C]/[B]/[J]/[M]/[Esc]</span>
    </div>
  );
}
