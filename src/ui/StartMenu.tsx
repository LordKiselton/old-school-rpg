import { useState, useEffect } from 'react';
import { loadSave } from '../engine/save';
import { useGame } from '../engine/state';
import { buildMap } from '../world/maps';
import { buildReferenceParty } from '../data/reference-party';
import { STARTER_PARTY_ITEMS } from '../party/character';
import { useSettings, type Settings } from '../engine/settings';
import { MenuBackdrop } from './MenuBackdrop';

// TODO: pick the final name (see the options offered in chat) and swap here.
const GAME_TITLE = 'Аркана';

function formatSavedAt(ts: number): string {
  const d = new Date(ts);
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

type Panel = 'main' | 'start' | 'settings';

const SETTING_ROWS: { key: keyof Settings; label: string }[] = [
  { key: 'shake', label: 'Тряска экрана' },
  { key: 'dust', label: 'Пыль в подземелье' },
  { key: 'damageNumbers', label: 'Числа урона' },
];

export function StartMenu() {
  const save = loadSave();
  const [panel, setPanel] = useState<Panel>('main');
  const settings = useSettings();
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const onChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onChange);
    onChange();
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen().catch(() => {});
  };

  const onRecommended = () => {
    const game = useGame.getState();
    game.init(buildMap('m1-dungeon'));
    game.setParty(buildReferenceParty());
    game.addItems(STARTER_PARTY_ITEMS.map((s) => ({ ...s })));
    game.setScene('dungeon');
  };
  const onCreate = () => useGame.getState().setScene('creation');
  const onLoad = () => {
    const ok = useGame.getState().loadFromSave(buildMap('m1-dungeon'));
    if (ok) useGame.getState().setScene('dungeon');
  };
  const onTestRoom = () => useGame.getState().initTestRoom(buildMap('test-room'));
  const onExit = () => {
    // Works in packaged (Tauri/Electron) builds; browsers usually block it.
    window.close();
  };

  return (
    <div className="start-menu">
      <MenuBackdrop />
      <div className="start-inner">
        <h1 className="start-title">{GAME_TITLE}</h1>

        {panel === 'main' && (
          <div className="start-buttons">
            <button className="confirm" onClick={() => setPanel('start')}>Начать игру</button>
            <button className="confirm" onClick={onLoad} disabled={!save}>
              Загрузить игру
              {save && <span className="start-meta">сейв от {formatSavedAt(save.savedAt)}</span>}
            </button>
            <button className="confirm test-room-btn" onClick={onTestRoom}>
              Тестовая комната
              <span className="start-meta">песочница механик</span>
            </button>
            <button className="confirm" onClick={() => setPanel('settings')}>Настройки</button>
            <button className="confirm" onClick={onExit}>Выход</button>
          </div>
        )}

        {panel === 'start' && (
          <div className="start-buttons">
            <button className="confirm" onClick={onRecommended}>
              Рекомендованная партия
              <span className="start-meta">4 класса · готовый баланс</span>
            </button>
            <button className="confirm" onClick={onCreate}>
              Создать свою партию
              <span className="start-meta">собрать 4 героев вручную</span>
            </button>
            <button className="confirm back-btn" onClick={() => setPanel('main')}>Назад</button>
          </div>
        )}

        {panel === 'settings' && (
          <div className="start-buttons settings-list">
            <button className="confirm setting-row" onClick={toggleFullscreen}>
              <span>Полноэкранный режим</span>
              <span className={`toggle ${isFullscreen ? 'on' : 'off'}`}>
                {isFullscreen ? 'Вкл' : 'Выкл'}
              </span>
            </button>
            {SETTING_ROWS.map((row) => (
              <button
                key={row.key}
                className="confirm setting-row"
                onClick={() => settings.toggle(row.key)}
              >
                <span>{row.label}</span>
                <span className={`toggle ${settings[row.key] ? 'on' : 'off'}`}>
                  {settings[row.key] ? 'Вкл' : 'Выкл'}
                </span>
              </button>
            ))}
            <button className="confirm back-btn" onClick={() => setPanel('main')}>Назад</button>
          </div>
        )}
      </div>
    </div>
  );
}
