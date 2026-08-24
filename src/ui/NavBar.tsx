/** On-screen navigation for the adventure screen — quick access to the
 *  per-hero overlays, journal and settings (mirrors the I/C/B/J hotkeys).
 *  2×3 grid under the minimap column; swaps with combat controls via ui-pop. */
import { useGame, type Overlay } from '../engine/state';
import { assetUrl } from '../engine/asset-url';
import { usePresence, UI_POP_EXIT_MS } from './usePresence';

const BUTTONS: {
  overlay: Exclude<Overlay, null>;
  icon: string;
  label: string;
}[] = [
  { overlay: 'inventory', icon: '/ui/nav/inventory.png', label: 'Инвентарь' },
  { overlay: 'character', icon: '/ui/nav/character.png', label: 'Герой' },
  { overlay: 'spells', icon: '/ui/nav/spells.png', label: 'Заклинания' },
  { overlay: 'quests', icon: '/ui/nav/quests.png', label: 'Журнал' },
  { overlay: 'map', icon: '/ui/nav/map.png', label: 'Карта' },
  { overlay: 'settings', icon: '/ui/nav/settings.png', label: 'Настройки' },
];

export function NavBar() {
  const overlay = useGame((s) => s.overlay);
  const setOverlay = useGame((s) => s.setOverlay);
  const scene = useGame((s) => s.scene);
  const { shown, phase } = usePresence(scene === 'dungeon' ? 'nav' : null, UI_POP_EXIT_MS);

  if (!shown) return null;

  return (
    <div className={`nav-bar hud-slot-${phase}`}>
      {BUTTONS.map((b) => (
        <button
          key={b.overlay}
          className={`nav-btn${overlay === b.overlay ? ' on' : ''}`}
          onClick={() => setOverlay(overlay === b.overlay ? null : b.overlay)}
          title={b.label}
        >
          <img className="nav-icon" src={assetUrl(b.icon)} alt="" draggable={false} width={64} height={64} />
          <span className="nav-label">{b.label}</span>
        </button>
      ))}
    </div>
  );
}
