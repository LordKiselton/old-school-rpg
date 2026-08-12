import { useState, useCallback, useEffect, useRef, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { loadSave, consumeSaveNotice } from '../engine/save';
import { useGame } from '../engine/state';
import { playSfx } from '../engine/audio';
import { buildMap } from '../world/maps';
import { buildReferenceParty } from '../data/reference-party';
import { STARTER_PARTY_ITEMS } from '../party/character';
import { useT } from '../i18n';
import { SettingsControls } from './SettingsControls';
import { MENU_POP_MS } from './MenuSceneTransition';
import { useMenuFlow } from './menu-flow';
import { MenuBrandTitle } from './MenuBrandTitle';

/** Collect focusable menu rows inside the current panel. */
function menuButtons(root: HTMLElement | null): HTMLButtonElement[] {
  if (!root) return [];
  return Array.from(
    root.querySelectorAll<HTMLButtonElement>('button.settings-item:not(:disabled)'),
  );
}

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

type Panel = 'main' | 'start' | 'settings' | 'tools';

/** Main-menu chrome only — key-art / frame live in the App menu shell. */
export function StartMenu() {
  const [save] = useState(() => loadSave());
  const [saveNotice] = useState(() => consumeSaveNotice());
  const [panel, setPanel] = useState<Panel>('main');
  const [panelPhase, setPanelPhase] = useState<'in' | 'out'>('in');
  const [tagline] = useState(() => TAGLINES[Math.floor(Math.random() * TAGLINES.length)]);
  const t = useT();
  const { enterGame } = useMenuFlow();
  const menuBodyRef = useRef<HTMLDivElement>(null);
  const lastSelectKey = useRef('');

  /** Hover / arrow focus over a menu row — `ui_menu_select` (not confirm click). */
  const playMenuSelect = useCallback((key: string) => {
    if (!key || key === lastSelectKey.current) return;
    lastSelectKey.current = key;
    playSfx('ui_menu_select');
  }, []);

  // After a panel swap, focus the first row so arrow keys work immediately.
  useEffect(() => {
    if (panelPhase !== 'in') return;
    lastSelectKey.current = '';
    const id = window.setTimeout(() => {
      const first = menuButtons(menuBodyRef.current)[0];
      first?.focus({ preventScroll: true });
    }, 0);
    return () => window.clearTimeout(id);
  }, [panel, panelPhase]);

  const onMenuKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const buttons = menuButtons(menuBodyRef.current);
    if (buttons.length < 2) return;
    const active = document.activeElement as HTMLElement | null;
    let idx = buttons.findIndex((b) => b === active);
    if (idx < 0) idx = 0;
    else idx = e.key === 'ArrowDown'
      ? (idx + 1) % buttons.length
      : (idx - 1 + buttons.length) % buttons.length;
    e.preventDefault();
    buttons[idx].focus({ preventScroll: true });
  };

  const switchPanel = useCallback((next: Panel) => {
    playSfx('ui_click');
    setPanelPhase('out');
    window.setTimeout(() => {
      setPanel(next);
      setPanelPhase('in');
    }, MENU_POP_MS);
  }, []);

  const onRecommended = () => {
    playSfx('ui_click');
    enterGame(() => {
      const game = useGame.getState();
      game.init(buildMap('m1-entry'));
      game.setParty(buildReferenceParty());
      game.addItems(STARTER_PARTY_ITEMS.map((s) => ({ ...s })), { silent: true });
      game.setScene('dungeon');
      game.playCutscene('intro');
    });
  };
  const onCreate = () => {
    playSfx('ui_click');
    useGame.getState().setScene('creation');
  };
  const onLoad = () => {
    playSfx('ui_click');
    enterGame(() => {
      const ok = useGame.getState().loadFromSave();
      if (ok) useGame.getState().setScene('dungeon');
    });
  };
  const onTestRoom = () => {
    playSfx('ui_click');
    enterGame(() => {
      useGame.getState().initTestRoom(buildMap('test-room'));
    });
  };
  const onSpellLab = () => {
    playSfx('ui_click');
    enterGame(() => {
      useGame.getState().startSpellLab();
    });
  };
  const onEnemyLab = () => {
    playSfx('ui_click');
    enterGame(() => {
      useGame.getState().startEnemyLab();
    });
  };
  const onMapEditor = () => {
    playSfx('ui_click');
    useGame.getState().setScene('map-editor');
  };
  const onSoundTool = () => {
    playSfx('ui_click');
    useGame.getState().setScene('sound-tool');
  };
  const onExit = () => {
    playSfx('ui_click');
    window.close();
  };

  return (
    <div className="start-chrome">
      <div className="start-inner">
        <header className="start-brand">
          <MenuBrandTitle />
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
              <div
                className="menu-body"
                ref={menuBodyRef}
                onKeyDown={onMenuKeyDown}
                onMouseLeave={() => { lastSelectKey.current = ''; }}
              >
                {panel === 'main' && (
                  <>
                    <button type="button" className="settings-item" onMouseEnter={() => playMenuSelect('main:start')} onFocus={() => playMenuSelect('main:start')} onClick={() => switchPanel('start')}>
                      {t('menu.startGame')}
                    </button>
                    <button type="button" className="settings-item" onMouseEnter={() => playMenuSelect('main:load')} onFocus={() => playMenuSelect('main:load')} onClick={onLoad} disabled={!save}>
                      <span className="settings-item-stack">
                        <span>{t('menu.loadGame')}</span>
                        {save && <span className="settings-sub">{t('menu.savedAt')} {formatSavedAt(save.savedAt)}</span>}
                      </span>
                    </button>
                    {!import.meta.env.PROD && (
                    <button type="button" className="settings-item settings-item--test" onMouseEnter={() => playMenuSelect('main:tools')} onFocus={() => playMenuSelect('main:tools')} onClick={() => switchPanel('tools')}>
                      <span className="settings-item-stack">
                        <span>{t('menu.tools')}</span>
                        <span className="settings-sub">{t('menu.tools.sub')}</span>
                      </span>
                    </button>
                    )}
                    <button type="button" className="settings-item" onMouseEnter={() => playMenuSelect('main:settings')} onFocus={() => playMenuSelect('main:settings')} onClick={() => switchPanel('settings')}>
                      {t('menu.settings')}
                    </button>
                    <button type="button" className="settings-item" onMouseEnter={() => playMenuSelect('main:exit')} onFocus={() => playMenuSelect('main:exit')} onClick={onExit}>
                      {t('menu.exit')}
                    </button>
                  </>
                )}

                {panel === 'start' && (
                  <>
                    <button type="button" className="settings-item" onMouseEnter={() => playMenuSelect('start:rec')} onFocus={() => playMenuSelect('start:rec')} onClick={onRecommended}>
                      <span className="settings-item-stack">
                        <span>{t('menu.recommended')}</span>
                        <span className="settings-sub">{t('menu.recommended.sub')}</span>
                      </span>
                    </button>
                    <button type="button" className="settings-item" onMouseEnter={() => playMenuSelect('start:create')} onFocus={() => playMenuSelect('start:create')} onClick={onCreate}>
                      <span className="settings-item-stack">
                        <span>{t('menu.createParty')}</span>
                        <span className="settings-sub">{t('menu.createParty.sub')}</span>
                      </span>
                    </button>
                    <button type="button" className="settings-item settings-item--back" onMouseEnter={() => playMenuSelect('start:back')} onFocus={() => playMenuSelect('start:back')} onClick={() => switchPanel('main')}>
                      ← {t('menu.back')}
                    </button>
                  </>
                )}

                {panel === 'tools' && !import.meta.env.PROD && (
                  <>
                    <button type="button" className="settings-item settings-item--test" onMouseEnter={() => playMenuSelect('tools:test')} onFocus={() => playMenuSelect('tools:test')} onClick={onTestRoom}>
                      <span className="settings-item-stack">
                        <span>{t('menu.testRoom')}</span>
                        <span className="settings-sub">{t('menu.testRoom.sub')}</span>
                      </span>
                    </button>
                    <button type="button" className="settings-item settings-item--test" onMouseEnter={() => playMenuSelect('tools:spell')} onFocus={() => playMenuSelect('tools:spell')} onClick={onSpellLab}>
                      <span className="settings-item-stack">
                        <span>{t('menu.spellLab')}</span>
                        <span className="settings-sub">{t('menu.spellLab.sub')}</span>
                      </span>
                    </button>
                    <button type="button" className="settings-item settings-item--test" onMouseEnter={() => playMenuSelect('tools:enemy')} onFocus={() => playMenuSelect('tools:enemy')} onClick={onEnemyLab}>
                      <span className="settings-item-stack">
                        <span>{t('menu.enemyLab')}</span>
                        <span className="settings-sub">{t('menu.enemyLab.sub')}</span>
                      </span>
                    </button>
                    {import.meta.env.DEV && (
                      <button type="button" className="settings-item settings-item--test" onMouseEnter={() => playMenuSelect('tools:map')} onFocus={() => playMenuSelect('tools:map')} onClick={onMapEditor}>
                        <span className="settings-item-stack">
                          <span>{t('menu.mapEditor')}</span>
                          <span className="settings-sub">{t('menu.mapEditor.sub')}</span>
                        </span>
                      </button>
                    )}
                    {import.meta.env.DEV && (
                      <button type="button" className="settings-item settings-item--test" onMouseEnter={() => playMenuSelect('tools:sound')} onFocus={() => playMenuSelect('tools:sound')} onClick={onSoundTool}>
                        <span className="settings-item-stack">
                          <span>{t('menu.soundTool')}</span>
                          <span className="settings-sub">{t('menu.soundTool.sub')}</span>
                        </span>
                      </button>
                    )}
                    <button type="button" className="settings-item settings-item--back" onMouseEnter={() => playMenuSelect('tools:back')} onFocus={() => playMenuSelect('tools:back')} onClick={() => switchPanel('main')}>
                      ← {t('menu.back')}
                    </button>
                  </>
                )}

                {panel === 'settings' && (
                  <>
                    <SettingsControls onMenuSelect={playMenuSelect} />
                    <button type="button" className="settings-item settings-item--back" onMouseEnter={() => playMenuSelect('settings:back')} onFocus={() => playMenuSelect('settings:back')} onClick={() => switchPanel('main')}>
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
