const FOV = (75 * Math.PI) / 180;

/** Project a world tile to LOGICAL fractions of the rendered view, matching
 *  the raycaster: `fracX` = horizontal position (0..1 across width),
 *  `sizeFrac` = sprite height as a fraction of the view height. Overlay
 *  layers are CSS-sized to the letterboxed canvas, so positioning children by
 *  these fractions (in %) is aspect-ratio / resize independent.
 *  Returns null when the tile is behind the camera. */
export function projectToView(
  ex: number, ey: number, vx: number, vy: number, angle: number,
): { fracX: number; sizeFrac: number } | null {
  const dirX = Math.cos(angle), dirY = Math.sin(angle);
  const planeScale = Math.tan(FOV / 2);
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
