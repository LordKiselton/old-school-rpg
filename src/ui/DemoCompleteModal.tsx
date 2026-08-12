/** Shown once after the demo-outro cutscene — playtest export, then main menu. */
import { useGame } from '../engine/state';
import { playSfx } from '../engine/audio';
import { downloadPlaytestLog } from '../playtest';
import { usePresence, OVERLAY_EXIT_MS } from './usePresence';

export function DemoCompleteModal() {
  const live = useGame((s) => s.pendingDemoComplete);
  const finish = useGame((s) => s.finishDemoComplete);
  const returnToMenu = useGame((s) => s.returnToMenu);
  const { shown, phase } = usePresence(live, OVERLAY_EXIT_MS);

  if (!shown) return null;

  const exitToMenu = () => {
    playSfx('ui_click');
    finish();
    returnToMenu('demo_done');
  };

  const saveAndExit = () => {
    playSfx('ui_click');
    downloadPlaytestLog();
    exitToMenu();
  };

  return (
    <div className={`overlay-root ${phase}`}>
      <div className="overlay-panel demo-complete-modal" onClick={(e) => e.stopPropagation()}>
        <h2>Демо пройдено</h2>
        <p className="demo-complete-blurb">
          Сохранить отчёт playtest? Файл JSON можно приложить к форме обратной связи.
        </p>
        <div className="demo-complete-actions">
          <button type="button" className="confirm" onClick={saveAndExit}>
            Сохранить и выйти
          </button>
          <button type="button" onClick={exitToMenu}>
            В меню без сохранения
          </button>
        </div>
      </div>
    </div>
  );
}
