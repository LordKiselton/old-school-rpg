import { loadSave } from '../engine/save';
import { useGame } from '../engine/state';

function formatSavedAt(ts: number): string {
  const d = new Date(ts);
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function StartMenu() {
  const save = loadSave();
  const map = useGame((s) => s.map);

  const onContinue = () => {
    if (!map) return;
    const ok = useGame.getState().loadFromSave(map);
    if (ok) useGame.getState().setScene('dungeon');
  };

  const onNewGame = () => {
    useGame.getState().setScene('creation');
  };

  const onTestRoom = () => {
    if (!map) return;
    useGame.getState().initTestRoom(map);
  };

  return (
    <div className="start-menu">
      <h1 className="start-title">vk-rpg</h1>
      <p className="start-sub">M&M-style first-person grid CRPG · демо</p>
      <div className="start-buttons">
        {save && (
          <button className="confirm" onClick={onContinue}>
            Продолжить
            <span className="start-meta">сейв от {formatSavedAt(save.savedAt)}</span>
          </button>
        )}
        <button className="confirm" onClick={onNewGame}>
          Новая игра
        </button>
        <button className="confirm test-room-btn" onClick={onTestRoom}>
          Тестовая комната
          <span className="start-meta">все 4 класса · все заклинания</span>
        </button>
      </div>
    </div>
  );
}
