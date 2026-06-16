/** Pause / settings menu: main menu, load game, settings (stub), controls. */
import { useState } from 'react';
import { useGame } from '../engine/state';
import { loadSave } from '../engine/save';
import { useSettings } from '../engine/settings';
import { useT, LANGS, LANG_LABEL } from '../i18n';

export function Settings() {
  const setOverlay = useGame((s) => s.setOverlay);
  const returnToMenu = useGame((s) => s.returnToMenu);
  const loadFromSave = useGame((s) => s.loadFromSave);
  const setScene = useGame((s) => s.setScene);
  const [showControls, setShowControls] = useState(false);
  const t = useT();
  const lang = useSettings((s) => s.lang);
  const setLang = useSettings((s) => s.setLang);
  const cycleLang = () => setLang(LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length]);

  const hasSave = loadSave() != null;

  const onLoad = () => {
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

          <button className="settings-item" onClick={() => returnToMenu()}>
            {t('pause.mainMenu')}
          </button>

          <button className="settings-item" onClick={onLoad} disabled={!hasSave}>
            {t('menu.loadGame')}
            {!hasSave && <span className="settings-sub">{t('pause.noSave')}</span>}
          </button>

          <button className="settings-item lang-row" onClick={cycleLang}>
            {t('settings.language')}
            <span className="settings-sub"> {LANG_LABEL[lang]}</span>
          </button>

          <button
            className={`settings-item${showControls ? ' on' : ''}`}
            onClick={() => setShowControls((v) => !v)}
          >
            {t('pause.controls')}
          </button>

          {showControls && (
            <ul className="settings-keys">
              <li><span>Движение</span><span>↑↓/WS · ←→/AD · Q/E</span></li>
              <li><span>Инвентарь</span><span>I</span></li>
              <li><span>Лист героя</span><span>C</span></li>
              <li><span>Заклинания</span><span>B</span></li>
              <li><span>Журнал</span><span>J</span></li>
              <li><span>Закрыть окно</span><span>Esc</span></li>
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
