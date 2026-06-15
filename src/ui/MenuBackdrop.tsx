/**
 * Arcane/cosmic particle backdrop for the main menu and loading screen.
 *
 * Self-contained canvas + RAF (does NOT touch the game's particle singleton).
 * Violet-dominant motes drift through a turbulent flow field with per-particle
 * wander, composited additively for a soft magical bloom — plus a sparse layer
 * of twinkling "stars". Aims for cosmos + a little chaos rather than tidy
 * geometric streamlines.
 */
import { useEffect, useRef } from 'react';

interface Mote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  color: [number, number, number];
  glow: number; // base alpha
}

interface Star {
  x: number;
  y: number;
  size: number;
  phase: number;
  speed: number;
  color: [number, number, number];
}

// Violet/magenta arcane palette + rare warm accent.
const PALETTE: [number, number, number][] = [
  [150, 80, 230],   // violet
  [185, 105, 245],  // light violet
  [120, 60, 210],   // deep violet
  [205, 120, 255],  // magenta-lilac
  [150, 110, 255],  // indigo
  [255, 180, 120],  // rare warm ember (sparse)
];
const pick = (): [number, number, number] => {
  // Warm accent only ~8% of the time — keep it mostly purple.
  const r = Math.random();
  return r < 0.08 ? PALETTE[5] : PALETTE[(Math.random() * 5) | 0];
};

/** Turbulent flow angle: layered sines at several scales → swirling, not laminar. */
function fieldAngle(x: number, y: number, t: number): number {
  const s = 0.0021;
  return (
    Math.sin(x * s + t * 0.00020) +
    Math.cos(y * s * 1.3 - t * 0.00026) +
    Math.sin((x - y) * s * 0.7 + t * 0.00015) +
    Math.cos((x + y) * s * 0.45 + t * 0.00009) * 1.2
  ) * 1.7;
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
    const motes: Mote[] = [];
    let stars: Star[] = [];

    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      // Re-seed the star field for the new size.
      const starCount = Math.min(90, Math.floor((w * h) / 14000));
      stars = Array.from({ length: starCount }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        size: Math.random() < 0.3 ? 2 : 1,
        phase: Math.random() * Math.PI * 2,
        speed: 0.001 + Math.random() * 0.0025,
        color: pick(),
      }));
    };
    resize();
    window.addEventListener('resize', resize);

    const targetCount = () => Math.min(340, Math.floor((w * h) / 3400));

    const spawn = (): Mote => {
      const fromEdge = Math.random() < 0.65;
      return {
        x: fromEdge ? Math.random() * w : Math.random() * w,
        y: fromEdge ? h + Math.random() * 40 : Math.random() * h,
        vx: (Math.random() - 0.5) * 0.04,
        vy: -0.008 - Math.random() * 0.02,
        age: fromEdge ? 0 : Math.random() * 2500,
        life: 5000 + Math.random() * 6000,
        // Bigger, varied motes; occasional large slow ones.
        size: Math.random() < 0.12 ? 5 + ((Math.random() * 3) | 0) : 2 + ((Math.random() * 3) | 0),
        color: pick(),
        glow: 0.4 + Math.random() * 0.45,
      };
    };

    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(48, now - last);
      last = now;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // Strong, near-neutral dark clear → trails fade FAST and stay the
      // particle's own colour (a heavy plum tint would recolour them).
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = 'rgba(7, 5, 12, 0.55)';
      ctx.fillRect(0, 0, w, h);

      ctx.globalCompositeOperation = 'lighter';

      // Twinkling stars (static positions, pulsing alpha).
      for (const s of stars) {
        s.phase += s.speed * dt;
        const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(s.phase));
        const [r, g, b] = s.color;
        ctx.fillStyle = `rgba(${r},${g},${b},${(tw * 0.6).toFixed(3)})`;
        ctx.fillRect(s.x | 0, s.y | 0, s.size, s.size);
      }

      // Drifting motes.
      const want = targetCount();
      while (motes.length < want) motes.push(spawn());

      for (let i = 0; i < motes.length; i++) {
        const p = motes[i];
        p.age += dt;
        if (p.age >= p.life || p.y < -24 || p.x < -24 || p.x > w + 24) {
          motes[i] = spawn();
          continue;
        }

        // Steer toward the turbulent field + a touch of random wander (chaos).
        const a = fieldAngle(p.x, p.y, now);
        const tx = Math.cos(a) * 0.055;
        const ty = Math.sin(a) * 0.055 - 0.01;
        p.vx += (tx - p.vx) * 0.035 + (Math.random() - 0.5) * 0.004;
        p.vy += (ty - p.vy) * 0.035 + (Math.random() - 0.5) * 0.004;
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        const f = p.age / p.life;
        let alpha = 1;
        if (f < 0.12) alpha = f / 0.12;
        else if (f > 0.68) alpha = (1 - f) / 0.32;
        alpha *= p.glow;

        const [r, g, b] = p.color;
        const s = p.size;
        // Soft 2-tone mote: brighter core + dimmer halo (no blur, just layered
        // additive rects) → reads as a glowing speck of arcane dust.
        ctx.fillStyle = `rgba(${r},${g},${b},${(alpha * 0.45).toFixed(3)})`;
        ctx.fillRect((p.x | 0) - 1, (p.y | 0) - 1, s + 2, s + 2);
        ctx.fillStyle = `rgba(${Math.min(255, r + 40)},${Math.min(255, g + 40)},${Math.min(255, b + 40)},${alpha.toFixed(3)})`;
        ctx.fillRect(p.x | 0, p.y | 0, s, s);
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
