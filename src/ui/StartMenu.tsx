import { loadSave } from '../engine/save';
import { useGame } from '../engine/state';
import { buildMap } from '../world/maps';
import { buildReferenceParty } from '../data/reference-party';
import { STARTER_PARTY_ITEMS } from '../party/character';
import { MenuBackdrop } from './MenuBackdrop';

function formatSavedAt(ts: number): string {
  const d = new Date(ts);
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function StartMenu() {
  const save = loadSave();

  const onContinue = () => {
    // Rebuild the map fresh so the latest layout is always used.
    const ok = useGame.getState().loadFromSave(buildMap('m1-dungeon'));
    if (ok) useGame.getState().setScene('dungeon');
  };

  const onRecommended = () => {
    // Mirror CharacterCreation.confirm, but with the fixed reference roster —
    // straight into the dungeon, no creation flow.
    const game = useGame.getState();
    game.init(buildMap('m1-dungeon'));
    game.setParty(buildReferenceParty());
    game.addItems(STARTER_PARTY_ITEMS.map((s) => ({ ...s })));
    game.setScene('dungeon');
  };

  const onNewGame = () => {
    useGame.getState().setScene('creation');
  };

  const onTestRoom = () => {
    useGame.getState().initTestRoom(buildMap('m1-dungeon'));
  };

  return (
    <div className="start-menu">
      <MenuBackdrop />
      <div className="start-inner">
      <h1 className="start-title">vk-rpg</h1>
      <p className="start-sub">M&M-style first-person grid CRPG · демо</p>
      <div className="start-buttons">
        {save && (
          <button className="confirm" onClick={onContinue}>
            Продолжить
            <span className="start-meta">сейв от {formatSavedAt(save.savedAt)}</span>
          </button>
        )}
        <button className="confirm" onClick={onRecommended}>
          Рекомендованная партия
          <span className="start-meta">4 класса · готовый баланс · быстрый старт</span>
        </button>
        <button className="confirm" onClick={onNewGame}>
          Создать свою партию
        </button>
        <button className="confirm test-room-btn" onClick={onTestRoom}>
          Тестовая комната
          <span className="start-meta">все 4 класса · все заклинания</span>
        </button>
      </div>
      </div>
    </div>
  );
}
