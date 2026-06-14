/**
 * Quake-style particle emitters for spell VFX. Each function below
 * orchestrates one spell's full visual: optional projectile flight from
 * caster to target, then an impact burst at the target. Pure code — no
 * sprite assets needed (the spell-*.png files remain only as static
 * spellbook icons).
 *
 * Tuning philosophy: BIG. Particle count + velocity + lifetime are all
 * dialled high so spells dominate the screen visually. canvas fillRect at
 * 1μs/particle means even 1000 simultaneous particles is trivial.
 */
import { particles, rand, lerp, pickColor, type ParticleSpawn } from '../engine/particles';

interface Vec2 {
  x: number;
  y: number;
}

/** Viewport canvas bounds (the actual painted dungeon area, accounting for
 *  letterboxing). Falls back to window if canvas not yet mounted. */
function viewportRect(): { x: number; y: number; w: number; h: number } {
  const canvas = document.querySelector('.viewport canvas') as HTMLCanvasElement | null;
  if (canvas) {
    const r = canvas.getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height };
  }
  return { x: 0, y: 0, w: window.innerWidth, h: window.innerHeight };
}

// Default caster position — bottom-center of the actual rendered viewport.
function casterOrigin(): Vec2 {
  const v = viewportRect();
  return { x: v.x + v.w / 2, y: v.y + v.h * 0.78 };
}

/**
 * Schedule a projectile that emits a trail of particles between origin and
 * target, then triggers an impact callback when it arrives.
 */
function projectile(
  origin: Vec2,
  target: Vec2,
  durationMs: number,
  trailColors: string[],
  trailDensity: number,
  onImpact: () => void,
): void {
  const start = performance.now();
  const tick = () => {
    const t = (performance.now() - start) / durationMs;
    if (t >= 1) {
      onImpact();
      return;
    }
    // Ease-out for the projectile trajectory — slows just before impact.
    const eased = 1 - Math.pow(1 - t, 2);
    const x = lerp(origin.x, target.x, eased);
    const y = lerp(origin.y, target.y, eased);
    // Drop trail particles (count = density)
    const trail: ParticleSpawn[] = [];
    for (let i = 0; i < trailDensity; i++) {
      trail.push({
        x: x + rand(-10, 10),
        y: y + rand(-10, 10),
        vx: rand(-0.08, 0.08),
        vy: rand(-0.08, 0.08),
        size: rand(3, 6),
        color: pickColor(trailColors),
        lifetime: rand(320, 620),
        fadeOut: 200,
      });
    }
    particles.emit(trail);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

// === Magic Arrow ========================================================

const MAGIC_ARROW_COLORS = ['#c97df0', '#9b6dd1', '#e0a8ff', '#fff'];

/** Projectile flight time per spell — used to sync damage application
 *  with the visual impact moment. 0 = instant (no projectile). */
const SPELL_PROJECTILE_MS: Record<string, number> = {
  'magic-arrow':       360,
  'fireball':          420,
  'lightning':         0,
  'cure-light-wounds': 0,
};

export function getSpellProjectileMs(spellId: string): number {
  return SPELL_PROJECTILE_MS[spellId] ?? 0;
}

export function fireMagicArrowVfx(target: Vec2): void {
  projectile(casterOrigin(), target, 360, MAGIC_ARROW_COLORS, 16, () => {
    const burst: ParticleSpawn[] = [];
    // Massive chunky radial burst
    for (let i = 0; i < 180; i++) {
      const a = rand(0, Math.PI * 2);
      const speed = rand(0.14, 0.55);
      burst.push({
        x: target.x + rand(-6, 6),
        y: target.y + rand(-6, 6),
        vx: Math.cos(a) * speed + rand(-0.06, 0.06),
        vy: Math.sin(a) * speed + rand(-0.06, 0.06),
        size: rand(5, 9),
        color: pickColor(MAGIC_ARROW_COLORS),
        lifetime: rand(600, 1100),
        drag: 0.002,
      });
    }
    // Bright dense core
    for (let i = 0; i < 70; i++) {
      const a = rand(0, Math.PI * 2);
      const r = rand(0, 28);
      burst.push({
        x: target.x + Math.cos(a) * r,
        y: target.y + Math.sin(a) * r,
        vx: Math.cos(a) * rand(0.04, 0.18),
        vy: Math.sin(a) * rand(0.04, 0.18),
        size: rand(5, 9),
        color: pickColor(['#fff', '#e0a8ff']),
        lifetime: rand(500, 850),
      });
    }
    particles.emit(burst);
  });
}

// === Fireball ===========================================================

const FIREBALL_CORE = ['#fff8a8', '#ffd76b', '#fff'];
const FIREBALL_FLAME = ['#ff7a3a', '#ff5028', '#c8443a'];
const FIREBALL_SMOKE = ['#5a3c30', '#3a2818', '#2a1810'];

export function fireFireballVfx(targets: Vec2[]): void {
  if (targets.length === 0) return;
  const centroid = {
    x: targets.reduce((a, t) => a + t.x, 0) / targets.length,
    y: targets.reduce((a, t) => a + t.y, 0) / targets.length,
  };
  const trail = [...FIREBALL_CORE, ...FIREBALL_FLAME];
  projectile(casterOrigin(), centroid, 420, trail, 14, () => {
    // Massive burst at each target + a centroid screen-wave
    for (const t of targets) {
      const burst: ParticleSpawn[] = [];
      // Massive bright core
      for (let i = 0; i < 110; i++) {
        const a = rand(0, Math.PI * 2);
        const speed = rand(0.2, 0.6);
        burst.push({
          x: t.x + rand(-8, 8),
          y: t.y + rand(-8, 8),
          vx: Math.cos(a) * speed + rand(-0.08, 0.08),
          vy: Math.sin(a) * speed + rand(-0.08, 0.08),
          size: rand(5, 10),
          color: pickColor(FIREBALL_CORE),
          lifetime: rand(500, 820),
          drag: 0.0025,
        });
      }
      // Big flame layer — wide chaotic
      for (let i = 0; i < 220; i++) {
        const a = rand(0, Math.PI * 2);
        const speed = rand(0.12, 0.46);
        burst.push({
          x: t.x + rand(-22, 22),
          y: t.y + rand(-18, 18),
          vx: Math.cos(a) * speed + rand(-0.08, 0.08),
          vy: Math.sin(a) * speed - 0.08 + rand(-0.05, 0.05),
          ay: -0.0002,
          size: rand(4, 9),
          color: pickColor(FIREBALL_FLAME),
          lifetime: rand(800, 1400),
          drag: 0.003,
        });
      }
      // Smoke
      for (let i = 0; i < 80; i++) {
        burst.push({
          x: t.x + rand(-46, 46),
          y: t.y + rand(-22, 22),
          vx: rand(-0.08, 0.08),
          vy: rand(-0.18, -0.04),
          size: rand(5, 8),
          color: pickColor(FIREBALL_SMOKE),
          lifetime: rand(1300, 2200),
          fadeOut: 900,
        });
      }
      particles.emit(burst);
    }
    // Centroid screen-wave
    const wave: ParticleSpawn[] = [];
    for (let i = 0; i < 280; i++) {
      const a = rand(0, Math.PI * 2);
      const speed = rand(0.45, 1.1);
      wave.push({
        x: centroid.x + rand(-10, 10),
        y: centroid.y + rand(-10, 10),
        vx: Math.cos(a) * speed + rand(-0.06, 0.06),
        vy: Math.sin(a) * speed + rand(-0.06, 0.06),
        size: rand(4, 7),
        color: pickColor([...FIREBALL_CORE, ...FIREBALL_FLAME]),
        lifetime: rand(600, 980),
        drag: 0.001,
      });
    }
    particles.emit(wave);
  });
}

// === Lightning ==========================================================

const LIGHTNING_CORE = ['#fff', '#fff8b0', '#ffe082'];
const LIGHTNING_GLOW = ['#a8d8ff', '#5a8db5', '#82a3c8'];

export function fireLightningVfx(target: Vec2): void {
  // Lightning is instant — thick zig-zag bolt from above to target
  const top = { x: target.x + rand(-30, 30), y: 0 };
  const segments = 9;
  let prev = top;
  const stamp: ParticleSpawn[] = [];
  for (let i = 1; i <= segments; i++) {
    const t = i / segments;
    const px = lerp(top.x, target.x, t) + (i < segments ? rand(-50, 50) : 0);
    const py = lerp(top.y, target.y, t);
    const dx = px - prev.x;
    const dy = py - prev.y;
    const len = Math.hypot(dx, dy);
    const steps = Math.max(14, Math.floor(len / 3));
    for (let s = 0; s <= steps; s++) {
      const u = s / steps;
      const x = prev.x + dx * u;
      const y = prev.y + dy * u;
      // Bright thick core
      for (let k = 0; k < 4; k++) {
        stamp.push({
          x: x + rand(-3, 3),
          y: y + rand(-3, 3),
          size: rand(4, 7),
          color: pickColor(LIGHTNING_CORE),
          lifetime: rand(240, 420),
        });
      }
      // Wider chaotic glow halo
      for (let k = 0; k < 4; k++) {
        stamp.push({
          x: x + rand(-10, 10),
          y: y + rand(-10, 10),
          size: rand(3, 6),
          color: pickColor(LIGHTNING_GLOW),
          lifetime: rand(360, 580),
        });
      }
    }
    // Branching forks — small extra bolts off main one
    if (i > 1 && i < segments && Math.random() < 0.5) {
      const forkLen = rand(30, 70);
      const forkAngle = Math.atan2(dy, dx) + rand(-1, 1);
      const fx = px + Math.cos(forkAngle) * forkLen;
      const fy = py + Math.sin(forkAngle) * forkLen;
      const fSteps = 12;
      for (let s = 0; s <= fSteps; s++) {
        const u = s / fSteps;
        stamp.push({
          x: lerp(px, fx, u),
          y: lerp(py, fy, u),
          size: rand(2, 4),
          color: pickColor(LIGHTNING_GLOW),
          lifetime: rand(180, 300),
        });
      }
    }
    prev = { x: px, y: py };
  }
  particles.emit(stamp);

  // Chunky chaotic impact spark
  const burst: ParticleSpawn[] = [];
  for (let i = 0; i < 110; i++) {
    const a = rand(-Math.PI, 0);
    const speed = rand(0.22, 0.58);
    burst.push({
      x: target.x + rand(-4, 4),
      y: target.y + rand(-4, 4),
      vx: Math.cos(a) * speed + rand(-0.06, 0.06),
      vy: Math.sin(a) * speed + rand(-0.06, 0.06),
      ay: 0.001,
      size: rand(3, 6),
      color: pickColor([...LIGHTNING_CORE, ...LIGHTNING_GLOW]),
      lifetime: rand(450, 850),
      drag: 0.002,
    });
  }
  for (let i = 0; i < 80; i++) {
    const a = rand(0, Math.PI * 2);
    const speed = rand(0.06, 0.22);
    burst.push({
      x: target.x,
      y: target.y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      size: rand(4, 7),
      color: pickColor(LIGHTNING_GLOW),
      lifetime: rand(650, 1100),
      fadeOut: 450,
    });
  }
  particles.emit(burst);
}

// === Heal (Cure Light Wounds) ==========================================

const HEAL_COLORS = ['#5fb56a', '#82c882', '#b8e8a0', '#fff', '#ffd76b', '#e8ffc0'];

export function fireHealVfx(target: Vec2): void {
  const burst: ParticleSpawn[] = [];
  const radiusX = 90;
  const radiusY = 120;
  // Waterfall of sparkles — bigger area, chunkier sizes
  for (let i = 0; i < 160; i++) {
    const ang = rand(-Math.PI * 0.95, -Math.PI * 0.05);
    const sx = target.x + Math.cos(ang) * rand(20, radiusX);
    const sy = target.y + Math.sin(ang) * rand(20, radiusY);
    burst.push({
      x: sx,
      y: sy,
      vx: (target.x - sx) * 0.0015 + rand(-0.06, 0.06),
      vy: rand(0.05, 0.18),
      size: rand(3, 6),
      color: pickColor(HEAL_COLORS),
      lifetime: rand(900, 1600),
      fadeOut: 700,
    });
  }
  // Aura ring around portrait
  for (let i = 0; i < 70; i++) {
    const ang = rand(0, Math.PI * 2);
    const r = rand(50, 90);
    burst.push({
      x: target.x + Math.cos(ang) * r,
      y: target.y + Math.sin(ang) * r,
      vx: Math.cos(ang) * rand(-0.06, 0.03),
      vy: Math.sin(ang) * rand(-0.08, -0.02),
      size: rand(3, 5),
      color: pickColor(HEAL_COLORS),
      lifetime: rand(700, 1300),
    });
  }
  particles.emit(burst);
  setTimeout(() => {
    const wave: ParticleSpawn[] = [];
    for (let i = 0; i < 80; i++) {
      const ang = rand(0, Math.PI * 2);
      const r = rand(0, 65);
      wave.push({
        x: target.x + Math.cos(ang) * r,
        y: target.y + Math.sin(ang) * r,
        vx: rand(-0.06, 0.06),
        vy: rand(-0.1, 0.05),
        size: rand(3, 5),
        color: pickColor(HEAL_COLORS),
        lifetime: rand(500, 1000),
      });
    }
    particles.emit(wave);
  }, 280);
}

// === Position helpers ==================================================

/** Resolve hero portrait centre on screen via DOM lookup. */
export function heroPortraitPos(heroId: string): Vec2 {
  const el = document.querySelector(
    `.party-hud .member-card[data-hero-id="${heroId}"] .member-frame`,
  );
  if (el) {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }
  return { x: window.innerWidth / 2, y: window.innerHeight * 0.85 };
}

/** Approximate enemy slot position relative to the actual painted viewport
 *  area (accounts for letterboxing). Slot offsets are fractions of the
 *  viewport width so they scale with screen size. */
export function enemySlotPos(slotIdx: number): Vec2 {
  const v = viewportRect();
  const cx = v.x + v.w / 2;
  const cy = v.y + v.h * 0.5; // raycaster renders enemies near vertical center
  const offsetFractions = [0, -0.22, 0.22, -0.36, 0.36];
  const f = offsetFractions[slotIdx] ?? 0;
  return { x: cx + f * v.w, y: cy };
}
