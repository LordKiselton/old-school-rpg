/**
 * Particle emitters for spell VFX.
 *
 * magic-arrow  — 3D-projected flight, directional punch-through impact
 * fireball     — 3D-projected flight, explosion + lingering afterburn
 * lightning    — instant bolt, horizontal arc at impact + top flash
 * heal         — sparkle waterfall (unchanged)
 */
import { particles, rand, lerp, pickColor, type ParticleSpawn } from '../engine/particles';

interface Vec2 { x: number; y: number }

/** Bounding rect of the main (non-dust) viewport canvas. */
/** On-screen rect of the rendered raycaster content. The canvas internal
 *  resolution now tracks the window aspect (see Viewport.computeLogicalW), so
 *  `object-fit: contain` fills the element exactly — the element rect IS the
 *  content rect, and fracX maps straight across it. */
export function viewportRect(): { x: number; y: number; w: number; h: number } {
  const canvas = document.querySelector('.viewport canvas:not(.dust-overlay)') as HTMLCanvasElement | null;
  if (canvas) {
    const r = canvas.getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height };
  }
  return { x: 0, y: 0, w: window.innerWidth, h: window.innerHeight };
}

function casterOrigin(): Vec2 {
  const v = viewportRect();
  return { x: v.x + v.w / 2, y: v.y + v.h * 0.78 };
}

/**
 * Perspective-aware projectile: flies from caster (bottom-center of screen)
 * to the target enemy slot in screen space, simulating depth by scaling
 * particle size from large (near) to small (far).
 */
function projectilePerspective(
  origin: Vec2,
  target: Vec2,
  durationMs: number,
  colors: string[],
  baseDensity: number,
  onImpact: (screenPos: Vec2) => void,
): void {
  const start = performance.now();
  const tick = () => {
    const elapsed = performance.now() - start;
    const t = elapsed / durationMs;
    if (t >= 1) { onImpact(target); return; }
    const eased = 1 - Math.pow(1 - t, 2);

    const x = lerp(origin.x, target.x, eased);
    const y = lerp(origin.y, target.y, eased);

    // Large near the caster, small near the enemy
    const sizeScale = lerp(2.4, 0.5, eased);
    const density = Math.max(6, Math.floor(baseDensity * 1.4 * sizeScale));
    const trail: ParticleSpawn[] = [];
    for (let i = 0; i < density; i++) {
      trail.push({
        x: x + rand(-8, 8) * sizeScale,
        y: y + rand(-8, 8) * sizeScale,
        vx: rand(-0.05, 0.05), vy: rand(-0.05, 0.05),
        size: rand(5, 12) * sizeScale,
        color: pickColor(colors),
        lifetime: rand(180, 400) * Math.max(0.3, sizeScale),
        fadeOut: 130,
      });
    }
    particles.emit(trail);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

// ── Spell projectile durations (ms) ─────────────────────────────────────────

const SPELL_PROJECTILE_MS: Record<string, number> = {
  'magic-arrow':       360,
  'fireball':          420,
  'lightning':         0,
  'cure-light-wounds': 0,
};
export function getSpellProjectileMs(spellId: string): number {
  return SPELL_PROJECTILE_MS[spellId] ?? 0;
}

// ── Magic Arrow ──────────────────────────────────────────────────────────────

const MAGIC_ARROW_COLORS = ['#c97df0', '#9b6dd1', '#e0a8ff', '#fff'];

export function fireMagicArrowVfx(target: Vec2, origin?: Vec2): void {
  const doImpact = (impactPos: Vec2) => {
    // Direction the projectile was travelling in screen space
    const origin = casterOrigin();
    const dx = impactPos.x - origin.x;
    const dy = impactPos.y - origin.y;
    const dlen = Math.hypot(dx, dy) || 1;
    const fx = dx / dlen, fy = dy / dlen;   // forward (punch-through)
    const px = -fy,       py = fx;           // perpendicular (sideways arc)

    const burst: ParticleSpawn[] = [];

    // Punch-through cone — particles continue forward past the target
    for (let i = 0; i < 150; i++) {
      const speed = rand(0.2, 0.78);
      const spread = rand(-0.55, 0.55);
      const ca = Math.cos(spread), sa = Math.sin(spread);
      burst.push({
        x: impactPos.x + rand(-9, 9),
        y: impactPos.y + rand(-9, 9),
        vx: (fx * ca - fy * sa) * speed + rand(-0.04, 0.04),
        vy: (fy * ca + fx * sa) * speed + rand(-0.04, 0.04),
        size: rand(6, 13),
        color: pickColor(MAGIC_ARROW_COLORS),
        lifetime: rand(480, 900),
        drag: 0.002,
      });
    }

    // Bright white core — stays near point of impact
    for (let i = 0; i < 75; i++) {
      burst.push({
        x: impactPos.x + rand(-10, 10),
        y: impactPos.y + rand(-10, 10),
        vx: rand(-0.14, 0.14), vy: rand(-0.14, 0.14),
        size: rand(8, 17),
        color: pickColor(['#fff', '#fff', '#e8c8ff']),
        lifetime: rand(160, 350), fadeOut: 140,
      });
    }

    // Sideways arc sparks — perpendicular to travel direction
    for (let i = 0; i < 90; i++) {
      const side = Math.random() > 0.5 ? 1 : -1;
      const speed = rand(0.14, 0.48);
      burst.push({
        x: impactPos.x, y: impactPos.y,
        vx: px * side * speed + fx * rand(0.02, 0.12),
        vy: py * side * speed + fy * rand(0.02, 0.12),
        size: rand(5, 9),
        color: pickColor(MAGIC_ARROW_COLORS),
        lifetime: rand(380, 720),
        drag: 0.001,
      });
    }

    particles.emit(burst);
  };

  projectilePerspective(origin ?? casterOrigin(), target, 360, MAGIC_ARROW_COLORS, 14, doImpact);
}

// ── Fireball ─────────────────────────────────────────────────────────────────

const FIREBALL_CORE  = ['#fff8a8', '#ffd76b', '#fff'];
const FIREBALL_FLAME = ['#ff7a3a', '#ff5028', '#c8443a'];
const FIREBALL_SMOKE = ['#5a3c30', '#3a2818', '#2a1810'];

function fireballImpact(screenTargets: Vec2[], centroid: Vec2): void {
  for (const t of screenTargets) {
    const burst: ParticleSpawn[] = [];
    for (let i = 0; i < 140; i++) {
      const a = rand(0, Math.PI * 2), speed = rand(0.28, 0.85);
      burst.push({
        x: t.x + rand(-12, 12), y: t.y + rand(-12, 12),
        vx: Math.cos(a) * speed + rand(-0.08, 0.08),
        vy: Math.sin(a) * speed + rand(-0.08, 0.08),
        size: rand(7, 15), color: pickColor(FIREBALL_CORE),
        lifetime: rand(500, 820), drag: 0.0025,
      });
    }
    for (let i = 0; i < 280; i++) {
      const a = rand(0, Math.PI * 2), speed = rand(0.16, 0.62);
      burst.push({
        x: t.x + rand(-32, 32), y: t.y + rand(-26, 26),
        vx: Math.cos(a) * speed + rand(-0.08, 0.08),
        vy: Math.sin(a) * speed - 0.08 + rand(-0.05, 0.05),
        ay: -0.0002, size: rand(6, 14), color: pickColor(FIREBALL_FLAME),
        lifetime: rand(800, 1400), drag: 0.003,
      });
    }
    for (let i = 0; i < 100; i++) {
      burst.push({
        x: t.x + rand(-64, 64), y: t.y + rand(-32, 32),
        vx: rand(-0.08, 0.08), vy: rand(-0.18, -0.04),
        size: rand(7, 12), color: pickColor(FIREBALL_SMOKE),
        lifetime: rand(1300, 2200), fadeOut: 900,
      });
    }
    particles.emit(burst);
  }

  // Centroid shockwave
  const wave: ParticleSpawn[] = [];
  for (let i = 0; i < 340; i++) {
    const a = rand(0, Math.PI * 2), speed = rand(0.6, 1.5);
    wave.push({
      x: centroid.x + rand(-14, 14), y: centroid.y + rand(-14, 14),
      vx: Math.cos(a) * speed + rand(-0.06, 0.06),
      vy: Math.sin(a) * speed + rand(-0.06, 0.06),
      size: rand(6, 11), color: pickColor([...FIREBALL_CORE, ...FIREBALL_FLAME]),
      lifetime: rand(600, 980), drag: 0.001,
    });
  }
  particles.emit(wave);

  // Afterburn — lingering embers that drift upward for ~2 s
  let tick = 0;
  const id = setInterval(() => {
    if (++tick > 13) { clearInterval(id); return; }
    const embers: ParticleSpawn[] = [];
    for (let i = 0; i < 22; i++) {
      embers.push({
        x: centroid.x + rand(-70, 70), y: centroid.y + rand(-40, 40),
        vx: rand(-0.05, 0.05), vy: rand(-0.12, -0.03),
        ay: -0.00008, size: rand(3, 7),
        color: pickColor(FIREBALL_FLAME),
        lifetime: rand(700, 1400), fadeOut: 600,
      });
    }
    particles.emit(embers);
  }, 140);
}

export function fireFireballVfx(targets: Vec2[], origin?: Vec2): void {
  if (targets.length === 0) return;
  const centroid = {
    x: targets.reduce((a, t) => a + t.x, 0) / targets.length,
    y: targets.reduce((a, t) => a + t.y, 0) / targets.length,
  };
  const trail = [...FIREBALL_CORE, ...FIREBALL_FLAME];
  projectilePerspective(origin ?? casterOrigin(), centroid, 420, trail, 14, () => {
    fireballImpact(targets, centroid);
  });
}

// ── Lightning ────────────────────────────────────────────────────────────────

const LIGHTNING_CORE = ['#fff', '#fff8b0', '#ffe082'];
const LIGHTNING_GLOW = ['#a8d8ff', '#5a8db5', '#82a3c8'];

export function fireLightningVfx(target: Vec2): void {
  const vp = viewportRect();

  // Brief top-of-screen flash (lightning floodlight from above)
  const topFlash: ParticleSpawn[] = [];
  for (let i = 0; i < 50; i++) {
    topFlash.push({
      x: vp.x + rand(0, vp.w), y: vp.y + rand(0, vp.h * 0.15),
      vx: rand(-0.02, 0.02), vy: rand(0.01, 0.04),
      size: rand(8, 18),
      color: pickColor(['#fff', '#fff', '#fffbe0']),
      lifetime: rand(60, 130), fadeOut: 90,
    });
  }
  particles.emit(topFlash);

  // Zig-zag bolt from above
  const top = { x: target.x + rand(-30, 30), y: vp.y };
  const segments = 10;
  let prev = top;
  const stamp: ParticleSpawn[] = [];
  for (let i = 1; i <= segments; i++) {
    const t = i / segments;
    const bx = lerp(top.x, target.x, t) + (i < segments ? rand(-55, 55) : 0);
    const by = lerp(top.y, target.y, t);
    const dx = bx - prev.x, dy = by - prev.y;
    const len = Math.hypot(dx, dy);
    const steps = Math.max(14, Math.floor(len / 3));
    for (let s = 0; s <= steps; s++) {
      const u = s / steps;
      const x = prev.x + dx * u, y = prev.y + dy * u;
      for (let k = 0; k < 4; k++) {
        stamp.push({ x: x + rand(-3, 3), y: y + rand(-3, 3),
          size: rand(4, 8), color: pickColor(LIGHTNING_CORE),
          lifetime: rand(240, 420) });
      }
      for (let k = 0; k < 4; k++) {
        stamp.push({ x: x + rand(-11, 11), y: y + rand(-11, 11),
          size: rand(3, 6), color: pickColor(LIGHTNING_GLOW),
          lifetime: rand(360, 580) });
      }
    }
    // Forks
    if (i > 1 && i < segments && Math.random() < 0.5) {
      const flen = rand(35, 75);
      const fa = Math.atan2(dy, dx) + rand(-1, 1);
      const fx = bx + Math.cos(fa) * flen, fy = by + Math.sin(fa) * flen;
      for (let s = 0; s <= 12; s++) {
        const u = s / 12;
        stamp.push({ x: lerp(bx, fx, u), y: lerp(by, fy, u),
          size: rand(2, 4), color: pickColor(LIGHTNING_GLOW),
          lifetime: rand(180, 300) });
      }
    }
    prev = { x: bx, y: by };
  }
  particles.emit(stamp);

  // Vertical impact sparks (existing upward burst)
  const burst: ParticleSpawn[] = [];
  for (let i = 0; i < 110; i++) {
    const a = rand(-Math.PI, 0), speed = rand(0.22, 0.58);
    burst.push({
      x: target.x + rand(-4, 4), y: target.y + rand(-4, 4),
      vx: Math.cos(a) * speed + rand(-0.06, 0.06),
      vy: Math.sin(a) * speed + rand(-0.06, 0.06),
      ay: 0.001, size: rand(3, 6),
      color: pickColor([...LIGHTNING_CORE, ...LIGHTNING_GLOW]),
      lifetime: rand(450, 850), drag: 0.002,
    });
  }

  // Horizontal arc — electricity crackling sideways at ground level
  for (let i = 0; i < 90; i++) {
    const side = Math.random() > 0.5 ? 1 : -1;
    const speed = rand(0.18, 0.6);
    burst.push({
      x: target.x + rand(-8, 8), y: target.y + rand(-5, 15),
      vx: side * speed + rand(-0.04, 0.04),
      vy: rand(-0.06, 0.06),
      ay: 0.0004, size: rand(2, 5),
      color: pickColor([...LIGHTNING_CORE, ...LIGHTNING_GLOW]),
      lifetime: rand(250, 520), drag: 0.003,
    });
  }

  // Dense glow pool
  for (let i = 0; i < 80; i++) {
    const a = rand(0, Math.PI * 2), r = rand(0, 65);
    burst.push({
      x: target.x + Math.cos(a) * r, y: target.y + Math.sin(a) * r,
      vx: Math.cos(a) * rand(-0.06, 0.03),
      vy: Math.sin(a) * rand(-0.08, -0.02),
      size: rand(4, 7), color: pickColor(LIGHTNING_GLOW),
      lifetime: rand(650, 1100), fadeOut: 450,
    });
  }

  particles.emit(burst);
}

// ── Heal (Cure Light Wounds) ─────────────────────────────────────────────────

const HEAL_COLORS = ['#5fb56a', '#82c882', '#b8e8a0', '#fff', '#ffd76b', '#e8ffc0'];

export function fireHealVfx(target: Vec2): void {
  const burst: ParticleSpawn[] = [];
  const radiusX = 90, radiusY = 120;
  for (let i = 0; i < 160; i++) {
    const ang = rand(-Math.PI * 0.95, -Math.PI * 0.05);
    const sx = target.x + Math.cos(ang) * rand(20, radiusX);
    const sy = target.y + Math.sin(ang) * rand(20, radiusY);
    burst.push({
      x: sx, y: sy,
      vx: (target.x - sx) * 0.0015 + rand(-0.06, 0.06),
      vy: rand(0.05, 0.18),
      size: rand(3, 6), color: pickColor(HEAL_COLORS),
      lifetime: rand(900, 1600), fadeOut: 700,
    });
  }
  for (let i = 0; i < 70; i++) {
    const ang = rand(0, Math.PI * 2), r = rand(50, 90);
    burst.push({
      x: target.x + Math.cos(ang) * r, y: target.y + Math.sin(ang) * r,
      vx: Math.cos(ang) * rand(-0.06, 0.03),
      vy: Math.sin(ang) * rand(-0.08, -0.02),
      size: rand(3, 5), color: pickColor(HEAL_COLORS),
      lifetime: rand(700, 1300),
    });
  }
  particles.emit(burst);
  setTimeout(() => {
    const wave: ParticleSpawn[] = [];
    for (let i = 0; i < 80; i++) {
      const ang = rand(0, Math.PI * 2), r = rand(0, 65);
      wave.push({
        x: target.x + Math.cos(ang) * r, y: target.y + Math.sin(ang) * r,
        vx: rand(-0.06, 0.06), vy: rand(-0.1, 0.05),
        size: rand(3, 5), color: pickColor(HEAL_COLORS),
        lifetime: rand(500, 1000),
      });
    }
    particles.emit(wave);
  }, 280);
}

// ── Position helpers ─────────────────────────────────────────────────────────

/** Sparkle burst when a consumable is used (heal = green, mana = blue). */
export function fireUseItemVfx(pos: Vec2, kind: 'heal-hp' | 'heal-mana'): void {
  const colors = kind === 'heal-mana'
    ? ['#5a8db5', '#6a92c8', '#a8d8ff', '#fff']
    : ['#5fb56a', '#82c882', '#b8e8a0', '#fff'];
  const burst: ParticleSpawn[] = [];
  for (let i = 0; i < 90; i++) {
    const a = rand(0, Math.PI * 2);
    const r = rand(0, 22);
    burst.push({
      x: pos.x + Math.cos(a) * r,
      y: pos.y + Math.sin(a) * r,
      vx: Math.cos(a) * rand(0.04, 0.16),
      vy: -rand(0.06, 0.26) + Math.sin(a) * 0.04,
      size: rand(4, 8),
      color: pickColor(colors),
      lifetime: rand(550, 1000),
      fadeOut: 420,
    });
  }
  particles.emit(burst);
}

/** Radial burst out of an equipment slot when gear is equipped. */
export function fireEquipVfx(pos: Vec2): void {
  const colors = ['#ffd76b', '#fff0b8', '#fff', '#c0c0c0'];
  const burst: ParticleSpawn[] = [];
  for (let i = 0; i < 70; i++) {
    const a = rand(0, Math.PI * 2);
    const speed = rand(0.14, 0.46);
    burst.push({
      x: pos.x, y: pos.y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      size: rand(4, 8),
      color: pickColor(colors),
      lifetime: rand(420, 780),
      drag: 0.004,
    });
  }
  particles.emit(burst);
}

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

export function enemySlotPos(slotIdx: number): Vec2 {
  const v = viewportRect();
  const cx = v.x + v.w / 2;
  const cy = v.y + v.h * 0.5;
  const offsetFractions = [0, -0.22, 0.22, -0.36, 0.36];
  const f = offsetFractions[slotIdx] ?? 0;
  return { x: cx + f * v.w, y: cy };
}

/** VFX position from an enemy's projected horizontal fraction (0..1) — matches
 *  where the raycaster actually draws the sprite, so attack effects land on the
 *  enemy regardless of slot index (indices shift when a flank tile is a wall). */
export function enemyVfxPos(fracX: number): Vec2 {
  const v = viewportRect();
  return { x: v.x + fracX * v.w, y: v.y + v.h * 0.5 };
}
