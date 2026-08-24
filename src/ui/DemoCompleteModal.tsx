/** Shown once after the demo-outro cutscene — return to main menu. */
import { useGame } from '../engine/state';
import { playSfx } from '../engine/audio';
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

  return (
    <div className={`overlay-root ${phase}`}>
      <div className="overlay-panel demo-complete-modal" onClick={(e) => e.stopPropagation()}>
        <h2>Демо пройдено</h2>
        <p className="demo-complete-blurb">
          Спасибо, что прошли демо. Полная версия игры появится позже.
        </p>
        <div className="demo-complete-actions">
          <button type="button" className="confirm" onClick={exitToMenu}>
            В главное меню
          </button>
        </div>
      </div>
    </div>
  );
}
