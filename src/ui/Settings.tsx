/** In-game pause menu (Esc, outside combat). Settings & controls are tucked
 *  behind their own buttons — expand on click, collapsed by default. */
import { useState } from 'react';
import { useGame } from '../engine/state';
import { playSfx } from '../engine/audio';
import { loadSave } from '../engine/save';
import { useT } from '../i18n';
import { SettingsControls } from './SettingsControls';

export function Settings() {
  const setOverlay = useGame((s) => s.setOverlay);
  const returnToMenu = useGame((s) => s.returnToMenu);
  const loadFromSave = useGame((s) => s.loadFromSave);
  const setScene = useGame((s) => s.setScene);
  const [showSettings, setShowSettings] = useState(false);
  const [showControls, setShowControls] = useState(false);
  const t = useT();

  const hasSave = loadSave() != null;

  const onLoad = () => {
    playSfx('ui_click');
    if (loadFromSave()) {
      setScene('dungeon');
      setOverlay(null);
    }
  };

  return (
    <div className="overlay-root" onClick={() => setOverlay(null)}>
      <div className="overlay-panel settings-panel" onClick={(e) => e.stopPropagation()}>
        <div className="overlay-header">
          <div className="overlay-section-title">{t('pause.title')}</div>
          <span className="overlay-hint">[Esc]</span>
        </div>

        <div className="settings-body">
          <button className="settings-item" onClick={() => setOverlay(null)}>
            {t('pause.continue')}
          </button>
          <button className="settings-item" onClick={() => { playSfx('ui_click'); returnToMenu(); }}>
            {t('pause.mainMenu')}
          </button>
          <button className="settings-item" onClick={onLoad} disabled={!hasSave}>
            {t('menu.loadGame')}
            {!hasSave && <span className="settings-sub">{t('pause.noSave')}</span>}
          </button>

          <button
            className={`settings-item${showSettings ? ' on' : ''}`}
            onClick={() => { playSfx('ui_click'); setShowSettings((v) => !v); }}
          >
            {t('settings.title')}
            <span className="settings-caret">{showSettings ? '▾' : '▸'}</span>
          </button>
          {showSettings && (
            <div className="settings-sub-panel">
              <SettingsControls />
            </div>
          )}

          <button
            className={`settings-item${showControls ? ' on' : ''}`}
            onClick={() => { playSfx('ui_click'); setShowControls((v) => !v); }}
          >
            {t('pause.controls')}
            <span className="settings-caret">{showControls ? '▾' : '▸'}</span>
          </button>
          {showControls && (
            <ul className="settings-keys">
              <li><span>Движение</span><span>↑↓/WS · ←→/AD · Q/E</span></li>
              <li><span>Инвентарь · Лист · Магия · Журнал</span><span>I · C · B · J</span></li>
              <li><span>Карта</span><span>M</span></li>
              <li><span>Пауза · закрыть окно</span><span>Esc</span></li>
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
