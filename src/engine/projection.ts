import type { Enemy } from '../world/enemy';

const FOV = (75 * Math.PI) / 180;
/** Reference aspect (320:200). At this aspect the FOV is exactly 75°; on wider
 *  screens the horizontal FOV widens proportionally (true widescreen, no
 *  stretch) — must match the raycaster's planeScale. */
const BASE_ASPECT = 320 / 200;

/** Project a world tile to LOGICAL fractions of the rendered view, matching
 *  the raycaster: `fracX` = horizontal position (0..1 across width),
 *  `sizeFrac` = sprite height as a fraction of the view height. The canvas
 *  fills the window, so we use the window aspect to widen the plane.
 *  Returns null when the tile is behind the camera. */
export function projectToView(
  ex: number, ey: number, vx: number, vy: number, angle: number,
): { fracX: number; sizeFrac: number } | null {
  const dirX = Math.cos(angle), dirY = Math.sin(angle);
  const aspect = window.innerWidth / window.innerHeight;
  const planeScale = Math.tan(FOV / 2) * (aspect / BASE_ASPECT);
  const planeX = -dirY * planeScale, planeY = dirX * planeScale;
  const sprX = ex + 0.5 - vx, sprY = ey + 0.5 - vy;
  const det = planeX * dirY - dirX * planeY;
  if (Math.abs(det) < 1e-9) return null;
  const invDet = 1 / det;
  const tX = invDet * (dirY * sprX - dirX * sprY);
  const tY = invDet * (-planeY * sprX + planeX * sprY);
  if (tY <= 0.05) return null;
  return { fracX: (1 + tX / tY) / 2, sizeFrac: 1 / tY };
}

/** The enemy's CURRENT visual world position — single source of truth for the
 *  sprite, HP bar and floating numbers so they always move together. Applies
 *  the tile-slide tween (`move`) and the attack lunge (`lunge`, a forward
 *  surge that pulses 0→peak→0). */
export function enemyVisualPos(e: Enemy, now: number): { x: number; y: number } {
  let x = e.x, y = e.y;
  if (e.move) {
    const t = Math.min(1, (now - e.move.t0) / e.move.duration);
    x = e.move.fromX + (e.x - e.move.fromX) * t;
    y = e.move.fromY + (e.y - e.move.fromY) * t;
  }
  if (e.lunge) {
    const t = (now - e.lunge.t0) / e.lunge.dur;
    if (t >= 0 && t <= 1) {
      // Aggressive strike: SNAP forward fast, hold a beat at full extension
      // (the impact lands), then recoil back more slowly. Same endpoints
      // (0 → peak → 0) and amplitude as the old sin pulse — only the timing is
      // front-loaded, so the lunge out looks sharp and the pull-back relaxed
      // (instead of the symmetric, mushy in-and-out).
      const STRIKE = 0.22; // quick burst to full extension
      const HOLD = 0.12;   // beat at the peak — the hit connects
      let pulse: number;
      if (t < STRIKE) {
        const p = t / STRIKE;
        pulse = 1 - (1 - p) * (1 - p) * (1 - p); // ease-out cubic: explosive out
      } else if (t < STRIKE + HOLD) {
        pulse = 1;
      } else {
        const p = (t - STRIKE - HOLD) / (1 - STRIKE - HOLD);
        pulse = (1 - p) * (1 - p); // ease-out recoil, settling into rest
      }
      x += e.lunge.dvx * pulse;
      y += e.lunge.dvy * pulse;
    }
  }
  return { x, y };
}
