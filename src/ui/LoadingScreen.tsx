/** First-boot loading screen — preloads every game texture before the menu, so
 *  the player never sees a blank sprite. Visually it's the MENU minus the
 *  buttons (same pixel key-art + frame + title) plus a progress bar, so boot
 *  dissolves seamlessly into the main menu. */
import { useState } from 'react';
import { GAME_TITLE } from '../meta';

/** Wry, on-theme loading lines (the wizard "ordering" things = loading). */
const LOADING_LINES = [
  'Колдун наводит порядок',
  'Будим тех, кому давно пора лежать',
  'Равняем строй',
  'Стираем пыль с вечности',
];

export function LoadingScreen({ progress }: { progress: number }) {
  const pct = Math.round(Math.max(0, Math.min(1, progress)) * 100);
  const [line] = useState(() => LOADING_LINES[Math.floor(Math.random() * LOADING_LINES.length)]);
  const [bgOk, setBgOk] = useState(true);

  return (
    <div className="loading-screen">
      {bgOk && (
        <div className="menu-bg-wrap">
          <img className="menu-bg" src="/ui/menu-bg.png" alt="" onError={() => setBgOk(false)} />
        </div>
      )}
      <div className="menu-scrim" />
      <div className="start-frame" />

      <div className="loading-content">
        <h1 className="loading-title">{GAME_TITLE}</h1>
        <div className="loading-bar">
          <div className="loading-bar-fill" style={{ width: `${pct}%` }} />
        </div>
        <div className="loading-label">{line}… {pct}%</div>
      </div>
    </div>
  );
}
