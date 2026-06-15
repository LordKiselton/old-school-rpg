import { useEffect, useRef } from 'react';
import { useGame } from '../engine/state';
import { useSettings } from '../engine/settings';

const H = 200;
const COUNT = 150;
const SPAWN_RADIUS = 8;
const FOV = (75 * Math.PI) / 180;
const BASE_ASPECT = 320 / 200;
/** Match Viewport: render width tracks the window aspect (widescreen). */
function computeW(): number {
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  return Math.max(280, Math.min(560, Math.round(H * aspect)));
}

interface Dust {
  worldX: number;
  worldY: number;
  worldZ: number;  // 0=floor, 1=ceiling, 0.5=eye level
  driftX: number;
  driftY: number;
  driftZ: number;
  size: number;
  baseAlpha: number;
  phase: number;
  phaseSpeed: number;
  r: number;
  g: number;
  b: number;
}

function spawn(cx: number, cy: number): Dust {
  const angle = Math.random() * Math.PI * 2;
  const dist = 0.8 + Math.random() * SPAWN_RADIUS;
  const warm = Math.random() > 0.4;
  return {
    worldX: cx + Math.cos(angle) * dist,
    worldY: cy + Math.sin(angle) * dist,
    worldZ: 0.3 + Math.random() * 0.4,
    driftX: (Math.random() - 0.5) * 0.0006,
    driftY: (Math.random() - 0.5) * 0.0006,
    driftZ: (Math.random() - 0.5) * 0.0003,
    size: 0.15 + Math.random() * 0.35,
    baseAlpha: 0.28 + Math.random() * 0.38,
    phase: Math.random(),
    phaseSpeed: 0.003 + Math.random() * 0.005,
    r: warm ? 210 + ((Math.random() * 45) | 0) : 160 + ((Math.random() * 40) | 0),
    g: warm ? 175 + ((Math.random() * 40) | 0) : 150 + ((Math.random() * 35) | 0),
    b: warm ? 100 + ((Math.random() * 50) | 0) : 130 + ((Math.random() * 40) | 0),
  };
}

export function DustOverlay() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particles = useRef<Dust[]>([]);
  const dustOn = useSettings((s) => s.dust);

  useEffect(() => {
    const { visual } = useGame.getState();
    particles.current = Array.from({ length: COUNT }, () => spawn(visual.x, visual.y));

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const applySize = () => {
      canvas.width = computeW();
      canvas.height = H;
      ctx.imageSmoothingEnabled = false;
    };
    applySize();
    window.addEventListener('resize', applySize);

    let raf = 0;
    let prev = performance.now();

    const loop = () => {
      const now = performance.now();
      const dt = Math.min(50, now - prev) / 16;
      prev = now;

      const { visual } = useGame.getState();
      const px = visual.x;
      const py = visual.y;
      const angle = visual.angle;

      const w = canvas.width; // tracks window aspect
      const dirX = Math.cos(angle);
      const dirY = Math.sin(angle);
      // Widescreen FOV — must match the raycaster so dust lines up with the world.
      const planeScale = Math.tan(FOV / 2) * ((w / H) / BASE_ASPECT);
      const planeX = -dirY * planeScale;
      const planeY = dirX * planeScale;
      const det = planeX * dirY - dirX * planeY;
      const invDet = Math.abs(det) < 1e-9 ? 0 : 1 / det;

      ctx.clearRect(0, 0, w, H);

      if (invDet === 0) {
        raf = requestAnimationFrame(loop);
        return;
      }

      const halfH = H / 2;

      for (const p of particles.current) {
        // Update
        p.worldX += p.driftX * dt;
        p.worldY += p.driftY * dt;
        p.worldZ += p.driftZ * dt;
        p.phase += p.phaseSpeed * dt;
        if (p.phase > 1) p.phase -= 1;
        if (p.worldZ < 0.15 || p.worldZ > 0.85) p.driftZ = -p.driftZ;

        // Respawn if too far from player
        const ddx = p.worldX - px;
        const ddy = p.worldY - py;
        if (ddx * ddx + ddy * ddy > SPAWN_RADIUS * SPAWN_RADIUS * 1.8) {
          const np = spawn(px, py);
          Object.assign(p, np);
          continue;
        }

        // Project to screen (same math as sprite raycaster)
        const sprX = p.worldX - px;
        const sprY = p.worldY - py;
        const transformX = invDet * (dirY * sprX - dirX * sprY);
        const transformY = invDet * (-planeY * sprX + planeX * sprY);

        if (transformY <= 0.2 || transformY > 10) continue;

        // Skip if outside horizontal FOV
        const camRatio = transformX / transformY;
        if (Math.abs(camRatio) > 1.3) continue;

        const screenX = (w / 2) * (1 + camRatio);
        // worldZ: 0.5 = eye level. positive offset = lower on screen
        const screenY = halfH + (0.5 - p.worldZ) * H / transformY;

        const screenSize = (p.size / transformY) * 7;
        if (screenSize < 0.4) continue;
        if (screenX < -screenSize || screenX > w + screenSize) continue;
        if (screenY < -screenSize || screenY > H + screenSize) continue;

        // Depth fog matching raycaster FADE_DIST=12
        const fog = Math.max(0, 1 - transformY / 10);

        const pulse = 0.45 + 0.55 * Math.sin(p.phase * Math.PI * 2);
        const a = p.baseAlpha * pulse * fog;
        if (a < 0.01) continue;

        ctx.fillStyle = `rgba(${p.r},${p.g},${p.b},${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(screenX, screenY, screenSize, 0, Math.PI * 2);
        ctx.fill();
      }

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', applySize);
    };
  }, [dustOn]);

  if (!dustOn) return null;

  return (
    <canvas
      ref={canvasRef}
      width={320}
      height={H}
      className="dust-overlay"
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        imageRendering: 'pixelated',
      }}
    />
  );
}
