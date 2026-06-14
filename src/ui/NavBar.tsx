/** On-screen navigation for the adventure screen — quick access to the
 *  per-hero overlays, journal and settings (mirrors the I/C/B/J hotkeys). */
import { useGame, type Overlay } from '../engine/state';

const BUTTONS: { overlay: Exclude<Overlay, null>; icon: string; label: string }[] = [
  { overlay: 'inventory', icon: '▤', label: 'Инвентарь' },
  { overlay: 'character', icon: '☻', label: 'Герой' },
  { overlay: 'spells', icon: '✦', label: 'Заклинания' },
  { overlay: 'quests', icon: '❖', label: 'Журнал' },
  { overlay: 'map', icon: '▦', label: 'Карта' },
  { overlay: 'settings', icon: '⚙', label: 'Настройки' },
];

export function NavBar() {
  const overlay = useGame((s) => s.overlay);
  const setOverlay = useGame((s) => s.setOverlay);

  return (
    <div className="nav-bar">
      {BUTTONS.map((b) => (
        <button
          key={b.overlay}
          className={`nav-btn${overlay === b.overlay ? ' on' : ''}`}
          onClick={() => setOverlay(overlay === b.overlay ? null : b.overlay)}
          title={b.label}
        >
          <span className="nav-icon">{b.icon}</span>
          <span className="nav-label">{b.label}</span>
        </button>
      ))}
    </div>
  );
}
