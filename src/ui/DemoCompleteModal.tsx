/** Shown once after the demo-outro cutscene — explore further or return to menu. */
import { useGame } from '../engine/state';
import { playSfx } from '../engine/audio';
import { usePresence, OVERLAY_EXIT_MS } from './usePresence';
import { useMenuFlow } from './menu-flow';

const TITLE = 'Вы прошли демо Багровой Башни!';
const BLURB_1 = 'Поздравляем! Спасибо, что отважились бросить вызов Багровой Башне.';
const BLURB_2 = 'Колдун скрылся, но залы еще таят в себе секреты. Сейчас можно побродить по подземелью или вернуться в меню.';
const BTN_EXPLORE = 'Продолжить исследование';
const BTN_MENU = 'В главное меню';

export function DemoCompleteModal() {
  const live = useGame((s) => s.pendingDemoComplete);
  const finish = useGame((s) => s.finishDemoComplete);
  const returnToMenu = useGame((s) => s.returnToMenu);
  const { fadeFromBlack, releaseCurtain } = useMenuFlow();
  const { shown, phase } = usePresence(live, OVERLAY_EXIT_MS);

  if (!shown) return null;

  const keepExploring = () => {
    playSfx('ui_click');
    finish();
    fadeFromBlack();
  };

  const exitToMenu = () => {
    playSfx('ui_click');
    releaseCurtain();
    returnToMenu('demo_done');
  };

  return (
    <div className={`overlay-root demo-complete-root ${phase}`}>
      <div className="overlay-panel demo-complete-modal" onClick={(e) => e.stopPropagation()}>
        <h2>{TITLE}</h2>
        <p className="demo-complete-blurb">{BLURB_1}</p>
        <p className="demo-complete-blurb">{BLURB_2}</p>
        <div className="demo-complete-actions">
          <button type="button" className="confirm" onClick={keepExploring}>
            {BTN_EXPLORE}
          </button>
          <button type="button" onClick={exitToMenu}>
            {BTN_MENU}
          </button>
        </div>
      </div>
    </div>
  );
}
