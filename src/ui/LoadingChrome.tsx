/** Boot loading chrome — same `.start-chrome` footprint as the main menu. */
import { useState } from 'react';
import { ASSET_CACHE_VER } from '../engine/asset-url';
import { MenuBrandTitle } from './MenuBrandTitle';

const LOADING_LINES = [
  'Колдун наводит порядок',
  'Будим тех, кому давно пора лежать',
  'Равняем строй',
  'Стираем пыль с вечности',
];

export function LoadingChrome({
  progress,
  leaving,
}: {
  progress: number;
  leaving?: boolean;
}) {
  const pct = Math.round(Math.max(0, Math.min(1, progress)) * 100);
  const [line] = useState(() => LOADING_LINES[Math.floor(Math.random() * LOADING_LINES.length)]);

  return (
    <div
      className={`boot-loading-overlay${leaving ? ' is-out' : ''}`}
      aria-hidden={leaving || undefined}
    >
      <div className="start-chrome">
        <div className="start-inner">
          <header className="start-brand">
            <MenuBrandTitle />
            {/* Reserve tagline height so the bar aligns with the menu panel. */}
            <div className="start-tagline start-tagline--slot" aria-hidden>&nbsp;</div>
          </header>
          <div className="start-panel">
            <div className="start-notice-slot" aria-hidden />
            <div className="loading-progress">
              <div className="loading-bar">
                <div className="loading-bar-fill" style={{ width: `${pct}%` }} />
              </div>
              <div className="loading-label">{line}… {pct}%</div>
              <div className="loading-build" aria-hidden>build {ASSET_CACHE_VER}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
