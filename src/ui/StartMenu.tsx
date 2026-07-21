import { useState, useCallback, type MouseEvent } from 'react';
import { loadSave, consumeSaveNotice } from '../engine/save';
import { useGame } from '../engine/state';
import { buildMap } from '../world/maps';
import { buildReferenceParty } from '../data/reference-party';
import { STARTER_PARTY_ITEMS } from '../party/character';
import { useT } from '../i18n';
import { GAME_TITLE } from '../meta';
import { SettingsControls } from './SettingsControls';
import { MENU_POP_MS } from './MenuSceneTransition';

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
  const [save] = useState(() => loadSave());
  const [saveNotice] = useState(() => consumeSaveNotice());
  const [panel, setPanel] = useState<Panel>('main');
  const [panelPhase, setPanelPhase] = useState<'in' | 'out'>('in');
  const [tagline] = useState(() => TAGLINES[Math.floor(Math.random() * TAGLINES.length)]);
  const [bgOk, setBgOk] = useState(true);
  const [logoOk, setLogoOk] = useState(true);
  const [par, setPar] = useState({ x: 0, y: 0 });
  const t = useT();

  const switchPanel = useCallback((next: Panel) => {
    setPanelPhase('out');
    window.setTimeout(() => {
      setPanel(next);
      setPanelPhase('in');
    }, MENU_POP_MS);
  }, []);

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
    game.playCutscene('intro');
  };
  const onCreate = () => useGame.getState().setScene('creation');
  const onLoad = () => {
    const ok = useGame.getState().loadFromSave();
    if (ok) useGame.getState().setScene('dungeon');
  };
  const onTestRoom = () => useGame.getState().initTestRoom(buildMap('test-room'));
  const onExit = () => window.close();

  return (
    <div className="start-menu" onMouseMove={onParallax}>
      {bgOk && (
        <div className="menu-bg-wrap" style={{ transform: `translate(${par.x}px, ${par.y}px)` }}>
          <img className="menu-bg" src="/ui/menu-bg.png" alt="" onError={() => setBgOk(false)} />
        </div>
      )}
      <div className="menu-scrim" />
      <div className="start-frame" />

      <div className="start-inner">
        <header className="start-brand">
          {logoOk
            ? <img className="start-logo" src="/ui/logo.png" alt={GAME_TITLE} onError={() => setLogoOk(false)} />
            : <h1 className="start-title">{GAME_TITLE}</h1>}
          <div className="start-tagline">{tagline}</div>
        </header>

        <div className="start-panel">
          <div className="start-notice-slot" aria-live="polite">
            {panel === 'main' && saveNotice === 'outdated' && (
              <div className="start-notice">{t('menu.saveOutdated')}</div>
            )}
          </div>

          <div className={`menu-panel-slot ui-pop-phase-${panelPhase}`}>
            <div className="menu-panel">
              <div className="menu-body">
                {panel === 'main' && (
                  <>
                    <button type="button" className="settings-item" onClick={() => switchPanel('start')}>
                      {t('menu.startGame')}
                    </button>
                    <button type="button" className="settings-item" onClick={onLoad} disabled={!save}>
                      <span className="settings-item-stack">
                        <span>{t('menu.loadGame')}</span>
                        {save && <span className="settings-sub">{t('menu.savedAt')} {formatSavedAt(save.savedAt)}</span>}
                      </span>
                    </button>
                    <button type="button" className="settings-item settings-item--test" onClick={onTestRoom}>
                      <span className="settings-item-stack">
                        <span>{t('menu.testRoom')}</span>
                        <span className="settings-sub">{t('menu.testRoom.sub')}</span>
                      </span>
                    </button>
                    <button type="button" className="settings-item" onClick={() => switchPanel('settings')}>
                      {t('menu.settings')}
                    </button>
                    <button type="button" className="settings-item" onClick={onExit}>
                      {t('menu.exit')}
                    </button>
                  </>
                )}

                {panel === 'start' && (
                  <>
                    <button type="button" className="settings-item" onClick={onRecommended}>
                      <span className="settings-item-stack">
                        <span>{t('menu.recommended')}</span>
                        <span className="settings-sub">{t('menu.recommended.sub')}</span>
                      </span>
                    </button>
                    <button type="button" className="settings-item" onClick={onCreate}>
                      <span className="settings-item-stack">
                        <span>{t('menu.createParty')}</span>
                        <span className="settings-sub">{t('menu.createParty.sub')}</span>
                      </span>
                    </button>
                    <button type="button" className="settings-item settings-item--back" onClick={() => switchPanel('main')}>
                      ← {t('menu.back')}
                    </button>
                  </>
                )}

                {panel === 'settings' && (
                  <>
                    <SettingsControls />
                    <button type="button" className="settings-item settings-item--back" onClick={() => switchPanel('main')}>
                      ← {t('menu.back')}
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="start-version">v0.0.1</div>
    </div>
  );
}
