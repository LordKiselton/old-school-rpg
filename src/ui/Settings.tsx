/** In-game pause menu (Esc, outside combat). Same panel model as StartMenu:
 *  main → settings / controls with «Назад», no accordions. */
import { useState, useCallback } from 'react';
import { useGame } from '../engine/state';
import { playSfx } from '../engine/audio';
import { loadSave } from '../engine/save';
import { useT } from '../i18n';
import { SettingsControls } from './SettingsControls';
import { ControlsHelp } from './ControlsHelp';
import { MENU_POP_MS } from './MenuSceneTransition';

type Panel = 'main' | 'settings' | 'controls' | 'quit-confirm';

export function Settings() {
  const setOverlay = useGame((s) => s.setOverlay);
  const returnToMenu = useGame((s) => s.returnToMenu);
  const loadFromSave = useGame((s) => s.loadFromSave);
  const setScene = useGame((s) => s.setScene);
  const [panel, setPanel] = useState<Panel>('main');
  const [panelPhase, setPanelPhase] = useState<'in' | 'out'>('in');
  const t = useT();

  const hasSave = loadSave() != null;

  const switchPanel = useCallback((next: Panel) => {
    playSfx('ui_click');
    setPanelPhase('out');
    window.setTimeout(() => {
      setPanel(next);
      setPanelPhase('in');
    }, MENU_POP_MS);
  }, []);

  const onLoad = () => {
    playSfx('ui_click');
    if (loadFromSave()) {
      setScene('dungeon');
      setOverlay(null);
    }
  };

  const title =
    panel === 'settings' ? t('settings.title')
    : panel === 'controls' ? t('pause.controls')
    : panel === 'quit-confirm' ? t('pause.quitConfirmTitle')
    : t('pause.title');

  return (
    <div className="overlay-root" onClick={() => setOverlay(null)}>
      <div className="overlay-panel settings-panel" onClick={(e) => e.stopPropagation()}>
        <div className="overlay-header">
          <div className="overlay-section-title">{title}</div>
          <span className="overlay-hint">[Esc]</span>
        </div>

        <div className={`settings-body ui-pop-phase-${panelPhase}`}>
          {panel === 'main' && (
            <>
              <button type="button" className="settings-item" onClick={() => setOverlay(null)}>
                {t('pause.continue')}
              </button>
              <button
                type="button"
                className="settings-item"
                onClick={() => switchPanel('quit-confirm')}
              >
                {t('pause.mainMenu')}
              </button>
              <button type="button" className="settings-item" onClick={onLoad} disabled={!hasSave}>
                {t('menu.loadGame')}
                {!hasSave && <span className="settings-sub">{t('pause.noSave')}</span>}
              </button>
              <button type="button" className="settings-item" onClick={() => switchPanel('settings')}>
                {t('settings.title')}
              </button>
              <button type="button" className="settings-item" onClick={() => switchPanel('controls')}>
                {t('pause.controls')}
              </button>
            </>
          )}

          {panel === 'quit-confirm' && (
            <>
              <p className="settings-quit-blurb">{t('pause.quitConfirmBody')}</p>
              <button
                type="button"
                className="settings-item"
                onClick={() => switchPanel('main')}
              >
                {t('pause.quitStay')}
              </button>
              <button
                type="button"
                className="settings-item settings-item--back"
                onClick={() => { playSfx('ui_click'); returnToMenu('quit_pause'); }}
              >
                {t('pause.quitLeave')}
              </button>
            </>
          )}

          {panel === 'settings' && (
            <>
              <SettingsControls />
              <button
                type="button"
                className="settings-item settings-item--back"
                onClick={() => switchPanel('main')}
              >
                ← {t('menu.back')}
              </button>
            </>
          )}

          {panel === 'controls' && (
            <>
              <ControlsHelp />
              <button
                type="button"
                className="settings-item settings-item--back"
                onClick={() => switchPanel('main')}
              >
                ← {t('menu.back')}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
