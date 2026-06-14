/**
 * Magical particle-stream backdrop for the main menu / loading screen.
 *
 * Self-contained: owns its own canvas + RAF loop (does NOT touch the game's
 * particle singleton). Particles are crisp little pixel rects — no blur, no
 * soft gradients — driven through a flowing curl-like field and composited
 * additively, so the streams glow like arcane energy while staying true to
 * the old-school pixel aesthetic.
 */
import { useEffect, useRef } from 'react';

interface P {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  color: [number, number, number];
}

// Arcane palette: gold, violet, cyan — drawn additively so overlaps bloom.
const PALETTE: [number, number, number][] = [
  [255, 215, 107], // gold
  [180, 140, 255], // violet
  [107, 212, 255], // cyan
  [255, 170, 120], // ember
];

/** Cheap layered-sine flow field → an angle at (x, y, t). */
function fieldAngle(x: number, y: number, t: number): number {
  const s = 0.0017;
  return (
    Math.sin(x * s + t * 0.00018) +
    Math.cos(y * s * 1.25 - t * 0.00023) +
    Math.sin((x + y) * s * 0.6 + t * 0.00013)
  ) * 1.5;
}

export function MenuBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let w = 0;
    let h = 0;
    let dpr = 1;
    const particles: P[] = [];

    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
    };
    resize();
    window.addEventListener('resize', resize);

    // Population scales with screen area, capped for perf.
    const targetCount = () => Math.min(420, Math.floor((w * h) / 2600));

    const spawn = (): P => {
      // Stream up from the bottom + scatter, so the field always has feed.
      const fromBottom = Math.random() < 0.7;
      return {
        x: Math.random() * w,
        y: fromBottom ? h + Math.random() * 40 : Math.random() * h,
        vx: 0,
        vy: -0.01 - Math.random() * 0.02,
        age: fromBottom ? 0 : Math.random() * 2000,
        life: 4000 + Math.random() * 5000,
        size: Math.random() < 0.22 ? 3 : Math.random() < 0.6 ? 2 : 1,
        color: PALETTE[(Math.random() * PALETTE.length) | 0],
      };
    };

    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(48, now - last);
      last = now;

      // Fade the previous frame instead of hard-clearing → motion trails
      // (still crisp pixels, just layered). Dark plum base tint.
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = 'rgba(8, 7, 16, 0.22)';
      ctx.fillRect(0, 0, w, h);

      // Top up population.
      const want = targetCount();
      while (particles.length < want) particles.push(spawn());

      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.age += dt;
        if (p.age >= p.life || p.y < -20 || p.x < -20 || p.x > w + 20) {
          particles[i] = spawn();
          continue;
        }

        // Steer velocity toward the flow field; bias gently upward.
        const a = fieldAngle(p.x, p.y, now);
        const tx = Math.cos(a) * 0.05;
        const ty = Math.sin(a) * 0.05 - 0.012;
        p.vx += (tx - p.vx) * 0.04;
        p.vy += (ty - p.vy) * 0.04;
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        // Alpha: ease in over first 12%, ease out over last 30%.
        const f = p.age / p.life;
        let alpha = 1;
        if (f < 0.12) alpha = f / 0.12;
        else if (f > 0.7) alpha = (1 - f) / 0.3;
        alpha *= 0.65;

        const [r, g, b] = p.color;
        ctx.fillStyle = `rgba(${r},${g},${b},${alpha})`;
        ctx.fillRect(Math.floor(p.x), Math.floor(p.y), p.size, p.size);
      }

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return <canvas ref={canvasRef} className="menu-backdrop" />;
}
