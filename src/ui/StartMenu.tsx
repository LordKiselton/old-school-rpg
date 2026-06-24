import { useState, type MouseEvent } from 'react';
import { loadSave, consumeSaveNotice } from '../engine/save';
import { useGame } from '../engine/state';
import { buildMap } from '../world/maps';
import { buildReferenceParty } from '../data/reference-party';
import { STARTER_PARTY_ITEMS } from '../party/character';
import { useT } from '../i18n';
import { GAME_TITLE } from '../meta';
import { SettingsControls } from './SettingsControls';

/** Wry narrator taglines under the title — one picked at random per visit.
 *  Unattributed (the cat is NOT on the menu), but in the house voice. */
const TAGLINES = [
  'Опять кто-то решил, что он герой.',
  'Бумаги говорят, башня пуста. Бумаги, как водится, врут.',
  'Четверо входят. Сколько выйдет — зависит от тебя.',
  'Не герои. Просто те, у кого кончились варианты получше.',
];

function formatSavedAt(ts: number): string {
  const d = new Date(ts);
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

type Panel = 'main' | 'start' | 'settings';

export function StartMenu() {
  // Run once on mount: loadSave() may set a notice (e.g. an outdated save was
  // dropped), which consumeSaveNotice() then reads. Order is significant.
  const [save] = useState(() => loadSave());
  const [saveNotice] = useState(() => consumeSaveNotice());
  const [panel, setPanel] = useState<Panel>('main');
  const [tagline] = useState(() => TAGLINES[Math.floor(Math.random() * TAGLINES.length)]);
  const [bgOk, setBgOk] = useState(true);
  const [logoOk, setLogoOk] = useState(true);
  const [par, setPar] = useState({ x: 0, y: 0 });
  const t = useT();

  // Subtle parallax: nudge the key-art a few px toward the cursor.
  const onParallax = (e: MouseEvent) => {
    const cx = e.clientX / window.innerWidth - 0.5;
    const cy = e.clientY / window.innerHeight - 0.5;
    setPar({ x: -cx * 16, y: -cy * 12 });
  };

  const onRecommended = () => {
    const game = useGame.getState();
    game.init(buildMap('m1-dungeon'));
    game.setParty(buildReferenceParty());
    game.addItems(STARTER_PARTY_ITEMS.map((s) => ({ ...s })));
    game.setScene('dungeon');
    game.playCutscene('intro'); // intro plays over the freshly-loaded dungeon
  };
  const onCreate = () => useGame.getState().setScene('creation');
  const onLoad = () => {
    const ok = useGame.getState().loadFromSave();
    if (ok) useGame.getState().setScene('dungeon');
  };
  const onTestRoom = () => useGame.getState().initTestRoom(buildMap('test-room'));
  const onExit = () => {
    // Works in packaged (Tauri/Electron) builds; browsers usually block it.
    window.close();
  };

  return (
    <div className="start-menu" onMouseMove={onParallax}>
      {/* Pixel key-art backdrop (drop public/ui/menu-bg.png). Falls back to the
          dark dithered gradient if absent. */}
      {bgOk && (
        <div className="menu-bg-wrap" style={{ transform: `translate(${par.x}px, ${par.y}px)` }}>
          <img className="menu-bg" src="/ui/menu-bg.png" alt="" onError={() => setBgOk(false)} />
        </div>
      )}
      <div className="menu-scrim" />
      <div className="start-frame" />

      <div className="start-inner">
        {logoOk
          ? <img className="start-logo" src="/ui/logo.png" alt={GAME_TITLE} onError={() => setLogoOk(false)} />
          : <h1 className="start-title">{GAME_TITLE}</h1>}
        <div className="start-tagline">{tagline}</div>

        {panel === 'main' && saveNotice === 'outdated' && (
          <div className="start-notice">{t('menu.saveOutdated')}</div>
        )}

        {panel === 'main' && (
          <div className="start-buttons">
            <button className="confirm" onClick={() => setPanel('start')}>{t('menu.startGame')}</button>
            <button className="confirm" onClick={onLoad} disabled={!save}>
              {t('menu.loadGame')}
              {save && <span className="start-meta">{t('menu.savedAt')} {formatSavedAt(save.savedAt)}</span>}
            </button>
            <button className="confirm test-room-btn" onClick={onTestRoom}>
              {t('menu.testRoom')}
              <span className="start-meta">{t('menu.testRoom.sub')}</span>
            </button>
            <button className="confirm" onClick={() => setPanel('settings')}>{t('menu.settings')}</button>
            <button className="confirm" onClick={onExit}>{t('menu.exit')}</button>
          </div>
        )}

        {panel === 'start' && (
          <div className="start-buttons">
            <button className="confirm" onClick={onRecommended}>
              {t('menu.recommended')}
              <span className="start-meta">{t('menu.recommended.sub')}</span>
            </button>
            <button className="confirm" onClick={onCreate}>
              {t('menu.createParty')}
              <span className="start-meta">{t('menu.createParty.sub')}</span>
            </button>
            <button className="confirm back-btn" onClick={() => setPanel('main')}>{t('menu.back')}</button>
          </div>
        )}

        {panel === 'settings' && (
          <div className="start-buttons settings-list">
            <SettingsControls />
            <button className="confirm back-btn" onClick={() => setPanel('main')}>{t('menu.back')}</button>
          </div>
        )}
      </div>
      <div className="start-version">v0.0.1</div>
    </div>
  );
}
