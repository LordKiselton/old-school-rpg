/** On-screen navigation for the adventure screen — quick access to the
 *  per-hero overlays, journal and settings (mirrors the I/C/B/J hotkeys). */
import { useGame, type Overlay } from '../engine/state';
import { playSfx } from '../engine/audio';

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

  return (
    <div className="nav-bar">
      {BUTTONS.map((b) => (
        <button
          key={b.overlay}
          className={`nav-btn${overlay === b.overlay ? ' on' : ''}`}
          onClick={() => {
            const next = overlay === b.overlay ? null : b.overlay;
            if (next) playSfx('ui_open');
            else playSfx('ui_click');
            setOverlay(next);
          }}
          title={b.label}
        >
          <img className="nav-icon" src={b.icon} alt="" draggable={false} width={64} height={64} />
          <span className="nav-label">{b.label}</span>
        </button>
      ))}
    </div>
  );
}
