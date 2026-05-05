/**
 * Quake-style particle system for VFX.
 *
 * Each particle is a small (1–4 px) coloured rect rendered to an overlay
 * canvas. No images, no sprites — pure pixel motion. This lets us add
 * unlimited new effects (spells, melee swooshes, status effects, ambient
 * embers) by just authoring an emitter config — no asset pipeline needed.
 *
 * The system is a vanilla singleton — particles mutate every frame and
 * we explicitly avoid React state to skip per-frame re-renders. Render
 * is driven from a RAF loop in ParticleOverlay.
 */

export interface Particle {
  x: number;
  y: number;
  vx: number; // px/ms
  vy: number;
  ax: number; // px/ms² (gravity etc.)
  ay: number;
  size: number; // px (drawn as a rect, snapped to integer pixels)
  color: string;
  bornAt: number;
  lifetime: number; // total ms
  /** Optional: if set, alpha fades to 0 over the last `fadeOut` ms. */
  fadeOut: number;
  /** Drag coefficient applied to velocity per ms (0 = no drag, 0.001 = mild). */
  drag: number;
}

export interface ParticleSpawn {
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  ax?: number;
  ay?: number;
  size?: number;
  color: string;
  lifetime: number;
  fadeOut?: number;
  drag?: number;
}

class ParticleSystem {
  private particles: Particle[] = [];
  private lastUpdate: number | null = null;

  emit(spawns: ParticleSpawn[]): void {
    const now = performance.now();
    for (const s of spawns) {
      this.particles.push({
        x: s.x,
        y: s.y,
        vx: s.vx ?? 0,
        vy: s.vy ?? 0,
        ax: s.ax ?? 0,
        ay: s.ay ?? 0,
        size: Math.max(1, Math.floor(s.size ?? 2)),
        color: s.color,
        bornAt: now,
        lifetime: s.lifetime,
        fadeOut: s.fadeOut ?? Math.min(120, s.lifetime * 0.35),
        drag: s.drag ?? 0,
      });
    }
  }

  update(now: number): void {
    if (this.lastUpdate == null) {
      this.lastUpdate = now;
      return;
    }
    const dt = Math.min(64, now - this.lastUpdate); // clamp big jumps (tab inactive)
    this.lastUpdate = now;

    const surviving: Particle[] = [];
    for (const p of this.particles) {
      const age = now - p.bornAt;
      if (age >= p.lifetime) continue; // dead

      // Integrate velocity (gravity etc.)
      p.vx += p.ax * dt;
      p.vy += p.ay * dt;
      // Drag
      if (p.drag > 0) {
        const decay = Math.max(0, 1 - p.drag * dt);
        p.vx *= decay;
        p.vy *= decay;
      }
      // Integrate position
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      surviving.push(p);
    }
    this.particles = surviving;
  }

  render(ctx: CanvasRenderingContext2D, now: number): void {
    if (this.particles.length === 0) return;
    // Disable any smoothing/aliasing — pure pixels.
    const prevAlpha = ctx.globalAlpha;
    for (const p of this.particles) {
      const age = now - p.bornAt;
      let alpha = 1;
      if (age > p.lifetime - p.fadeOut) {
        alpha = Math.max(0, (p.lifetime - age) / p.fadeOut);
      }
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.floor(p.x), Math.floor(p.y), p.size, p.size);
    }
    ctx.globalAlpha = prevAlpha;
  }

  count(): number {
    return this.particles.length;
  }

  /** Wipe all particles (e.g. on scene change). */
  clear(): void {
    this.particles.length = 0;
  }
}

export const particles = new ParticleSystem();

// Dev-only: expose the singleton on window so that eval-based tests
// (which import via ?t=timestamp and get a *different* module instance)
// can poke the same particles array the running page renders.
if (import.meta.env.DEV) {
  (globalThis as Record<string, unknown>).__particles = particles;
}

// === Helpers ===========================================================

export function rand(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

export function randAngle(): number {
  return Math.random() * Math.PI * 2;
}

/** Linear interpolation. */
export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Pick a random colour from an array. */
export function pickColor(colors: string[]): string {
  return colors[Math.floor(Math.random() * colors.length)];
}
