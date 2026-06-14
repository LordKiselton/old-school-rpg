/** Pause / settings menu: main menu, load game, settings (stub), controls. */
import { useState } from 'react';
import { useGame } from '../engine/state';
import { loadSave } from '../engine/save';

export function Settings() {
  const setOverlay = useGame((s) => s.setOverlay);
  const returnToMenu = useGame((s) => s.returnToMenu);
  const loadFromSave = useGame((s) => s.loadFromSave);
  const setScene = useGame((s) => s.setScene);
  const map = useGame((s) => s.map);
  const [showControls, setShowControls] = useState(false);

  const hasSave = loadSave() != null;

  const onLoad = () => {
    if (map && loadFromSave(map)) {
      setScene('dungeon');
      setOverlay(null);
    }
  };

  return (
    <div className="overlay-root" onClick={() => setOverlay(null)}>
      <div className="overlay-panel settings-panel" onClick={(e) => e.stopPropagation()}>
        <div className="overlay-header">
          <div className="overlay-section-title">Меню</div>
          <span className="overlay-hint">[Esc]</span>
        </div>

        <div className="settings-body">
          <button className="settings-item" onClick={() => setOverlay(null)}>
            Продолжить
          </button>

          <button className="settings-item" onClick={() => returnToMenu()}>
            Главное меню
          </button>

          <button className="settings-item" onClick={onLoad} disabled={!hasSave}>
            Загрузить игру
            {!hasSave && <span className="settings-sub"> нет сохранения</span>}
          </button>

          <button className="settings-item" disabled>
            Настройки
            <span className="settings-sub"> скоро</span>
          </button>

          <button
            className={`settings-item${showControls ? ' on' : ''}`}
            onClick={() => setShowControls((v) => !v)}
          >
            Управление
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
