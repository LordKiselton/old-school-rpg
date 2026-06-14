/** First-boot loading screen. Shows a load bar while every game texture is
 *  warmed into the browser cache, so the player never sees a frame of
 *  missing/blank sprites. Art for the backdrop will be dropped in later —
 *  for now it's the menu particle backdrop + a bar. */
import { MenuBackdrop } from './MenuBackdrop';

export function LoadingScreen({ progress }: { progress: number }) {
  const pct = Math.round(Math.max(0, Math.min(1, progress)) * 100);
  return (
    <div className="loading-screen">
      <MenuBackdrop />
      <div className="loading-content">
        <h1 className="loading-title">vk-rpg</h1>
        <div className="loading-bar">
          <div className="loading-bar-fill" style={{ width: `${pct}%` }} />
        </div>
        <div className="loading-label">Загрузка ресурсов… {pct}%</div>
      </div>
    </div>
  );
}
