/**
 * Per-spell particle VFX — shared pixel passport + delivery-family silhouettes.
 *
 * Pixel sizes are clamped to spark / mote / chunk / flash so every spell shares
 * one visual language. Differentiation comes from motion geometry (projectile,
 * sky strike, nova, silhouette, column, dome, pillars), not from "who is fatter".
 */
import { particles, rand, lerp, pickColor, type ParticleSpawn } from '../engine/particles';
import { getPickSpriteGeom } from '../engine/raycaster';
import type { SpellId } from './spells';

interface Vec2 { x: number; y: number }

/** On-screen rect of the rendered raycaster content (widescreen canvas fills
 *  the element, so the element rect IS the content rect). */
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

// ── Pixel passport (Quake-scale ≈ 2×) ───────────────────────────────────────

/** Global motion/spread multiplier — trajectories, arcs, blast radii. */
const S = 2;

/** Pixel passport — Quake-scale (≈2× base). Ordinary particles: spark/mote/chunk;
 *  flash is a rare 1–2 frame core pop only. */
const PX = {
  spark: [4, 8] as const,    // bolts, rings, shards  (base 2–4 ×2)
  mote:  [6, 12] as const,   // smoke, heal, ash, auras (base 3–6 ×2)
  chunk: [10, 16] as const,  // impact cores, fire, rock (base 5–8 ×2)
  flash: [16, 24] as const,  // 1–2 frame bursts only (base 8–12 ×2)
};

function px(kind: keyof typeof PX): number {
  const [lo, hi] = PX[kind];
  return rand(lo, hi + 0.999);
}

/** Short caster spark so instant spells share the "cast happened" beat (~80 ms). */
function casterSpark(origin: Vec2 | undefined, colors: readonly string[]): void {
  const o = origin ?? casterOrigin();
  const b: ParticleSpawn[] = [];
  const n = 10 + Math.floor(Math.random() * 11); // 10–20
  for (let i = 0; i < n; i++) {
    const a = rand(0, Math.PI * 2), speed = rand(0.12, 0.42) * S;
    b.push({
      x: o.x + rand(-8, 8) * S, y: o.y + rand(-8, 8) * S,
      vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 0.06,
      size: px('spark'), color: pickColor(colors as string[]),
      lifetime: rand(70, 110), fadeOut: 60,
    });
  }
  particles.emit(b);
}

// ── Palettes ─────────────────────────────────────────────────────────────────

const PAL = {
  arcane:     ['#c97df0', '#9b6dd1', '#e0a8ff', '#fff'],
  arcaneCore: ['#fff', '#fff', '#e8c8ff'],
  frost:      ['#a8e0ff', '#7fc8ff', '#dff4ff', '#fff'],
  frostCore:  ['#fff', '#eaf7ff', '#bfe8ff'],
  fireCore:   ['#fff8a8', '#ffd76b', '#fff'],
  fireFlame:  ['#ff7a3a', '#ff5028', '#c8443a'],
  fireSmoke:  ['#5a3c30', '#3a2818', '#2a1810'],
  stormCore:  ['#fff', '#fff8b0', '#ffe082'],
  stormGlow:  ['#a8d8ff', '#5a8db5', '#82a3c8'],
  poison:     ['#7bd64a', '#4fa12a', '#9be86a', '#c8ff8a'],
  poisonDark: ['#3a6a20', '#2a4a18'],
  voidCore:   ['#fff', '#e8ffe0', '#c8ff90'],
  voidAcid:   ['#9bff4a', '#6ae020', '#c8ff70', '#dfff98'],
  voidDark:   ['#2a1038', '#1a0828', '#3a1850', '#0e1a08'],
  holy:       ['#ffe9a0', '#ffd76b', '#fff6d8', '#fff'],
  holyRay:    ['#fff', '#fff2c0'],
  heal:       ['#5fb56a', '#82c882', '#b8e8a0', '#fff', '#e8ffc0'],
  bless:      ['#ffe9a0', '#ffd76b', '#fff', '#f0c860'],
  ward:       ['#bfe8ff', '#7fc8ff', '#ffe9a0', '#fff'],
  rock:       ['#6a5240', '#4a3828', '#3a2a1c'],
};

// ── Generic projectile ─────────────────────────────────────────────────────

/** Perspective projectile: flies from `origin` to `target`, mild size falloff
 *  for depth (kept inside the pixel passport), then `onImpact`. */
function projectilePerspective(
  origin: Vec2,
  target: Vec2,
  durationMs: number,
  colors: readonly string[],
  baseDensity: number,
  onImpact: (screenPos: Vec2) => void,
  opts?: { lobbed?: boolean },
): void {
  const start = performance.now();
  const lobbed = !!opts?.lobbed;
  const tick = () => {
    const elapsed = performance.now() - start;
    const t = elapsed / durationMs;
    if (t >= 1) { onImpact(target); return; }
    const eased = 1 - Math.pow(1 - t, 2);
    const x = lerp(origin.x, target.x, eased);
    // Lobbed orbs arc upward; straight bolts stay on the line.
    const y = lobbed
      ? lerp(origin.y, target.y, eased) - Math.sin(eased * Math.PI) * (70 * S)
      : lerp(origin.y, target.y, eased);
    // Mild depth falloff — stay inside the passport (plan: ~1.35 → 0.7).
    const sizeScale = lerp(1.35, 0.7, eased);
    const density = Math.max(6, Math.floor(baseDensity * sizeScale));
    const trail: ParticleSpawn[] = [];
    for (let i = 0; i < density; i++) {
      const kind = lobbed
        ? (Math.random() < 0.55 ? 'chunk' : 'mote')
        : (Math.random() < 0.65 ? 'mote' : 'spark');
      trail.push({
        x: x + rand(-8, 8) * sizeScale,
        y: y + rand(-8, 8) * sizeScale,
        vx: rand(-0.05, 0.05), vy: rand(-0.05, 0.05),
        size: px(kind) * sizeScale,
        color: pickColor(colors as string[]),
        lifetime: rand(160, 320) * Math.max(0.55, sizeScale * 0.7),
        fadeOut: 110,
      });
    }
    particles.emit(trail);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function projectile(
  pal: readonly string[],
  origin: Vec2 | undefined,
  target: Vec2,
  ms: number,
  onImpact: (p: Vec2) => void,
  opts?: { lobbed?: boolean; density?: number },
): void {
  projectilePerspective(
    origin ?? casterOrigin(),
    target,
    ms,
    pal,
    opts?.density ?? 18,
    onImpact,
    opts,
  );
}

// ── Impacts ──────────────────────────────────────────────────────────────────

/** Arcane punch-through: forward cone + bright core + sideways arc. */
function impactArcane(pos: Vec2): void {
  const origin = casterOrigin();
  const dx = pos.x - origin.x, dy = pos.y - origin.y;
  const dl = Math.hypot(dx, dy) || 1;
  const fx = dx / dl, fy = dy / dl;
  const sx = -fy, sy = fx;
  const burst: ParticleSpawn[] = [];
  for (let i = 0; i < 140; i++) {
    const speed = rand(0.35, 1.15) * S * 0.55;
    const spread = rand(-0.55, 0.55);
    const ca = Math.cos(spread), sa = Math.sin(spread);
    burst.push({
      x: pos.x + rand(-12, 12) * S * 0.5, y: pos.y + rand(-12, 12) * S * 0.5,
      vx: (fx * ca - fy * sa) * speed + rand(-0.04, 0.04),
      vy: (fy * ca + fx * sa) * speed + rand(-0.04, 0.04),
      size: px('mote'), color: pickColor(PAL.arcane),
      lifetime: rand(480, 900), drag: 0.002,
    });
  }
  // Rare core flash — not a soap-bubble of fat pixels.
  for (let i = 0; i < 8; i++) {
    burst.push({
      x: pos.x + rand(-8, 8), y: pos.y + rand(-8, 8),
      vx: rand(-0.1, 0.1), vy: rand(-0.1, 0.1),
      size: px('flash'), color: pickColor(PAL.arcaneCore),
      lifetime: rand(80, 140), fadeOut: 80,
    });
  }
  for (let i = 0; i < 85; i++) {
    const side = Math.random() > 0.5 ? 1 : -1;
    const speed = rand(0.22, 0.65) * S * 0.55;
    burst.push({
      x: pos.x, y: pos.y,
      vx: sx * side * speed + fx * rand(0.03, 0.14),
      vy: sy * side * speed + fy * rand(0.03, 0.14),
      size: px('spark'), color: pickColor(PAL.arcane),
      lifetime: rand(380, 720), drag: 0.001,
    });
  }
  particles.emit(burst);
}

/** Fire bloom (fireball) — radial flame + smoke, no rock debris. */
function burstFire(t: Vec2, scale = 1): void {
  const burst: ParticleSpawn[] = [];
  for (let i = 0; i < 10 * scale; i++) {
    burst.push({
      x: t.x + rand(-12, 12), y: t.y + rand(-12, 12),
      vx: rand(-0.14, 0.14), vy: rand(-0.14, 0.14),
      size: px('flash'), color: pickColor(PAL.fireCore),
      lifetime: rand(80, 140), fadeOut: 70,
    });
  }
  for (let i = 0; i < 180 * scale; i++) {
    const a = rand(0, Math.PI * 2), speed = rand(0.28, 1.05) * S * 0.55;
    burst.push({
      x: t.x + rand(-40, 40), y: t.y + rand(-32, 32),
      vx: Math.cos(a) * speed + rand(-0.08, 0.08),
      vy: Math.sin(a) * speed - 0.08 + rand(-0.05, 0.05),
      ay: -0.0002, size: px('chunk'), color: pickColor(PAL.fireFlame),
      lifetime: rand(750, 1300), drag: 0.003,
    });
  }
  for (let i = 0; i < 90 * scale; i++) {
    burst.push({
      x: t.x + rand(-90, 90), y: t.y + rand(-48, 48),
      vx: rand(-0.08, 0.08), vy: rand(-0.22, -0.04),
      size: px('mote'), color: pickColor(PAL.fireSmoke),
      lifetime: rand(1200, 2100), fadeOut: 900,
    });
  }
  particles.emit(burst);
}

function fireExplosion(targets: Vec2[]): void {
  if (targets.length === 0) return;
  for (const t of targets) burstFire(t, 1);
  const c = centroid(targets);
  const wave: ParticleSpawn[] = [];
  for (let i = 0; i < 220; i++) {
    const a = rand(0, Math.PI * 2), speed = rand(0.85, 2.0) * S * 0.5;
    wave.push({
      x: c.x + rand(-16, 16), y: c.y + rand(-16, 16),
      vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
      size: px('spark'), color: pickColor([...PAL.fireCore, ...PAL.fireFlame]),
      lifetime: rand(520, 900), drag: 0.001,
    });
  }
  particles.emit(wave);
  let tick = 0;
  const id = setInterval(() => {
    if (++tick > 12) { clearInterval(id); return; }
    const embers: ParticleSpawn[] = [];
    for (let i = 0; i < 18; i++) {
      embers.push({
        x: c.x + rand(-100, 100), y: c.y + rand(-55, 55),
        vx: rand(-0.05, 0.05), vy: rand(-0.14, -0.03), ay: -0.00008,
        size: px('spark'), color: pickColor(PAL.fireFlame),
        lifetime: rand(650, 1300), fadeOut: 550,
      });
    }
    particles.emit(embers);
  }, 140);
}

/** Frost shatter: angular shards + mist + ice spikes (single-target family). */
function impactFrost(pos: Vec2, soft = false): void {
  const b: ParticleSpawn[] = [];
  const nShard = soft ? 60 : 130;
  for (let i = 0; i < nShard; i++) {
    const a = rand(0, Math.PI * 2), speed = rand(0.4, soft ? 1.0 : 1.5) * S * 0.55;
    b.push({
      x: pos.x + rand(-8, 8), y: pos.y + rand(-8, 8),
      vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, ay: 0.0006,
      size: px('spark'), color: pickColor(PAL.frost),
      lifetime: rand(400, 820), drag: 0.003,
    });
  }
  if (!soft) {
    for (let i = 0; i < 55; i++) {
      b.push({
        x: pos.x + rand(-40, 40), y: pos.y + rand(-30, 30),
        vx: rand(-0.04, 0.04), vy: rand(-0.1, -0.02),
        size: px('mote'), color: pickColor(PAL.frost),
        lifetime: rand(650, 1200), fadeOut: 550,
      });
    }
    for (let k = 0; k < 7; k++) {
      const ang = (k / 7) * Math.PI * 2 + rand(-0.15, 0.15);
      for (let s = 0; s <= 14; s++) {
        const r = s * (4.2 * S * 0.55);
        b.push({
          x: pos.x + Math.cos(ang) * r, y: pos.y + Math.sin(ang) * r,
          size: px('spark'), color: pickColor(PAL.frostCore),
          lifetime: rand(260, 500), fadeOut: 200,
        });
      }
    }
  }
  particles.emit(b);
}

/** Venom: drip cloud + falling droplets + lingering fumes. */
function impactPoison(pos: Vec2): void {
  const b: ParticleSpawn[] = [];
  for (let i = 0; i < 130; i++) {
    const a = rand(0, Math.PI * 2), r = rand(0, 48);
    b.push({
      x: pos.x + Math.cos(a) * r, y: pos.y + Math.sin(a) * r,
      vx: rand(-0.07, 0.07), vy: rand(-0.08, 0.03),
      size: px('mote'), color: pickColor(PAL.poison),
      lifetime: rand(850, 1600), fadeOut: 650, drag: 0.002,
    });
  }
  for (let i = 0; i < 70; i++) {
    b.push({
      x: pos.x + rand(-44, 44), y: pos.y + rand(-10, 10),
      vx: rand(-0.05, 0.05), vy: rand(0.1, 0.3), ay: 0.0007,
      size: px('spark'), color: pickColor(PAL.poisonDark),
      lifetime: rand(650, 1200),
    });
  }
  for (let i = 0; i < 40; i++) {
    b.push({
      x: pos.x + rand(-52, 52), y: pos.y + rand(-40, 8),
      vx: rand(-0.03, 0.03), vy: rand(-0.03, 0.04), ay: 0.0005,
      size: px('spark'), color: pickColor(PAL.poison),
      lifetime: rand(750, 1400), fadeOut: 500,
    });
  }
  particles.emit(b);
  let tick = 0;
  const id = setInterval(() => {
    if (++tick > 12) { clearInterval(id); return; }
    const fumes: ParticleSpawn[] = [];
    for (let i = 0; i < 16; i++) {
      fumes.push({
        x: pos.x + rand(-48, 48), y: pos.y + rand(-16, 32),
        vx: rand(-0.04, 0.04), vy: rand(-0.14, -0.03),
        size: px('mote'), color: pickColor(PAL.poison),
        lifetime: rand(650, 1300), fadeOut: 550,
      });
    }
    particles.emit(fumes);
  }, 120);
}

/** Lightning: sky zig-zag (spark) + compact ground pop (chunk flash). */
function impactLightning(pos: Vec2, primary = true): void {
  const vp = viewportRect();
  if (primary) {
    const topFlash: ParticleSpawn[] = [];
    for (let i = 0; i < 36; i++) {
      topFlash.push({
        x: vp.x + rand(0, vp.w), y: vp.y + rand(0, vp.h * 0.14),
        vx: rand(-0.03, 0.03), vy: rand(0.01, 0.04),
        size: px('flash'), color: pickColor(['#fff', '#fffbe0']),
        lifetime: rand(55, 120), fadeOut: 80,
      });
    }
    particles.emit(topFlash);
  }
  const top = { x: pos.x + rand(-40, 40), y: vp.y };
  const segments = primary ? 10 : 6;
  let prev = top;
  const stamp: ParticleSpawn[] = [];
  for (let i = 1; i <= segments; i++) {
    const t = i / segments;
    const bx = lerp(top.x, pos.x, t) + (i < segments ? rand(-70, 70) : 0);
    const by = lerp(top.y, pos.y, t);
    const dx = bx - prev.x, dy = by - prev.y;
    const len = Math.hypot(dx, dy);
    const steps = Math.max(12, Math.floor(len / 3));
    for (let s = 0; s <= steps; s++) {
      const u = s / steps;
      const x = prev.x + dx * u, y = prev.y + dy * u;
      stamp.push({
        x: x + rand(-3, 3), y: y + rand(-3, 3),
        size: px('spark'), color: pickColor(PAL.stormCore), lifetime: rand(220, 400),
      });
      stamp.push({
        x: x + rand(-10, 10), y: y + rand(-10, 10),
        size: px('spark'), color: pickColor(PAL.stormGlow), lifetime: rand(320, 540),
      });
    }
    if (primary && i > 1 && i < segments && Math.random() < 0.5) {
      const flen = rand(45, 95);
      const fa = Math.atan2(dy, dx) + rand(-1, 1);
      const fx = bx + Math.cos(fa) * flen, fy = by + Math.sin(fa) * flen;
      for (let s = 0; s <= 12; s++) {
        const u = s / 12;
        stamp.push({
          x: lerp(bx, fx, u), y: lerp(by, fy, u),
          size: px('spark'), color: pickColor(PAL.stormGlow), lifetime: rand(180, 300),
        });
      }
    }
    prev = { x: bx, y: by };
  }
  particles.emit(stamp);
  const burst: ParticleSpawn[] = [];
  const nPop = primary ? 90 : 45;
  for (let i = 0; i < nPop; i++) {
    const a = rand(-Math.PI, 0), speed = rand(0.3, 0.85) * S * 0.55;
    const useChunk = Math.random() < 0.35;
    burst.push({
      x: pos.x, y: pos.y,
      vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, ay: 0.001,
      size: px(useChunk ? 'chunk' : 'spark'),
      color: pickColor([...PAL.stormCore, ...PAL.stormGlow]),
      lifetime: rand(400, 780), drag: 0.002,
    });
  }
  if (primary) {
    // Rare core flash (1–2 frames), not a full burst of fat pixels.
    for (let i = 0; i < 6; i++) {
      burst.push({
        x: pos.x + rand(-8, 8), y: pos.y + rand(-8, 8),
        vx: rand(-0.1, 0.1), vy: rand(-0.1, 0.1),
        size: px('flash'), color: pickColor(PAL.stormCore),
        lifetime: rand(70, 120), fadeOut: 70,
      });
    }
  }
  particles.emit(burst);
}

function lightningArc(a: Vec2, b: Vec2): void {
  const stamp: ParticleSpawn[] = [];
  const segs = 8;
  let prev = a;
  for (let i = 1; i <= segs; i++) {
    const t = i / segs;
    const jx = i < segs ? rand(-32, 32) : 0;
    const jy = i < segs ? rand(-32, 32) : 0;
    const cx = lerp(a.x, b.x, t) + jx;
    const cy = lerp(a.y, b.y, t) + jy;
    const dx = cx - prev.x, dy = cy - prev.y;
    const steps = Math.max(8, Math.floor(Math.hypot(dx, dy) / 3.5));
    for (let s = 0; s <= steps; s++) {
      const u = s / steps;
      const x = prev.x + dx * u, y = prev.y + dy * u;
      stamp.push({
        x: x + rand(-3, 3), y: y + rand(-3, 3),
        size: px('spark'), color: pickColor(PAL.stormCore), lifetime: rand(200, 360),
      });
      stamp.push({
        x: x + rand(-10, 10), y: y + rand(-10, 10),
        size: px('spark'), color: pickColor(PAL.stormGlow), lifetime: rand(280, 460),
      });
    }
    prev = { x: cx, y: cy };
  }
  particles.emit(stamp);
}

/** Holy column (smite) or compact bolt impact (holy-bolt). */
function impactHoly(pos: Vec2, kind: 'column' | 'bolt' | 'flash'): void {
  const vp = viewportRect();
  const b: ParticleSpawn[] = [];
  if (kind === 'column' || kind === 'flash') {
    const colH = Math.max(40, pos.y - vp.y);
    const cols = kind === 'column' ? 220 : 48;
    const widen = kind === 'column' ? 52 : 18;
    for (let i = 0; i < cols; i++) {
      const u = Math.random();
      const y = vp.y + u * colH;
      const spread = lerp(5, widen, u);
      b.push({
        x: pos.x + rand(-spread, spread), y,
        vx: rand(-0.03, 0.03), vy: rand(0.03, 0.16),
        size: px(kind === 'column' ? 'mote' : 'spark'),
        color: pickColor(PAL.holy), lifetime: rand(300, 680), fadeOut: 240,
      });
    }
  }
  const rays = kind === 'column' ? 100 : kind === 'bolt' ? 55 : 36;
  for (let i = 0; i < rays; i++) {
    const a = rand(0, Math.PI * 2), speed = rand(0.28, kind === 'column' ? 1.25 : 0.7) * S * 0.55;
    b.push({
      x: pos.x, y: pos.y,
      vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
      size: px('spark'), color: pickColor(PAL.holy),
      lifetime: rand(380, 820), drag: 0.002,
    });
  }
  if (kind === 'column') {
    // Wide floor ring — smite reads as column + ring, not "fat holy bolt".
    for (let i = 0; i < 110; i++) {
      const a = rand(0, Math.PI * 2), r = rand(85, 160);
      b.push({
        x: pos.x + Math.cos(a) * r, y: pos.y + Math.sin(a) * r * 0.55,
        vx: Math.cos(a) * 0.05, vy: rand(-0.12, -0.03),
        size: px('spark'), color: pickColor(PAL.holyRay),
        lifetime: rand(600, 1200), fadeOut: 500,
      });
    }
    for (let i = 0; i < 8; i++) {
      b.push({
        x: pos.x + rand(-10, 10), y: pos.y + rand(-10, 10),
        size: px('flash'), color: pickColor(PAL.holyRay),
        lifetime: rand(80, 130), fadeOut: 70,
      });
    }
  } else if (kind === 'bolt') {
    // Compact bolt — small ground kiss, scale ~0.9 vs smite.
    for (let i = 0; i < 28; i++) {
      const a = rand(0, Math.PI * 2), r = rand(28, 55);
      b.push({
        x: pos.x + Math.cos(a) * r, y: pos.y + Math.sin(a) * r * 0.55,
        vx: Math.cos(a) * 0.03, vy: rand(-0.06, -0.015),
        size: px('spark'), color: pickColor(PAL.holyRay),
        lifetime: rand(400, 720), fadeOut: 340,
      });
    }
  }
  particles.emit(b);
}

/** Void rift (arcane-blast): dark core + fracture rings — not an arrow cone. */
function impactArcaneVoid(pos: Vec2): void {
  const b: ParticleSpawn[] = [];
  for (let i = 0; i < 12; i++) {
    b.push({
      x: pos.x + rand(-14, 14), y: pos.y + rand(-14, 14),
      vx: rand(-0.08, 0.08), vy: rand(-0.08, 0.08),
      size: px('flash'), color: pickColor(PAL.voidDark),
      lifetime: rand(90, 150), fadeOut: 80,
    });
  }
  for (let i = 0; i < 95; i++) {
    const a = rand(0, Math.PI * 2), speed = rand(0.4, 1.15) * S * 0.55;
    b.push({
      x: pos.x, y: pos.y,
      vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
      size: px('mote'), color: pickColor([...PAL.arcane, ...PAL.arcaneCore]),
      lifetime: rand(380, 760), drag: 0.0025,
    });
  }
  for (const ring of [36, 62, 92]) {
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2 + rand(-0.06, 0.06);
      b.push({
        x: pos.x + Math.cos(a) * ring, y: pos.y + Math.sin(a) * ring * 0.7,
        vx: Math.cos(a) * 0.09, vy: Math.sin(a) * 0.06,
        size: px('spark'), color: pickColor(PAL.arcaneCore),
        lifetime: rand(260, 500), fadeOut: 200,
      });
    }
  }
  particles.emit(b);
}

function sampleSilhouettePoints(enemyId: string | undefined, fallback: Vec2): Vec2[] {
  const vp = viewportRect();
  const geom = enemyId ? getPickSpriteGeom(enemyId, 'enemy') : null;
  if (geom && geom.aw > 0 && geom.ah > 0) {
    const pts: Vec2[] = [];
    const stepX = Math.max(2, Math.floor(geom.aw / 28));
    const stepY = Math.max(2, Math.floor(geom.ah / 36));
    const mapX = (texX: number) => {
      const u = (texX + 0.5) / geom.aw;
      const cx = geom.drawStartX + u * geom.spriteWidth;
      return vp.x + (cx / geom.canvasW) * vp.w;
    };
    const mapY = (texY: number) => {
      const v = (texY + 0.5) / geom.ah;
      const cy = geom.drawStartY + v * (geom.drawEndY - geom.drawStartY);
      return vp.y + (cy / geom.canvasH) * vp.h;
    };
    for (let ty = 0; ty < geom.ah; ty += stepY) {
      for (let tx = 0; tx < geom.aw; tx += stepX) {
        if (geom.alpha[ty * geom.aw + tx]! < 64) continue;
        pts.push({
          x: mapX(tx) + rand(-1.5, 1.5),
          y: mapY(ty) + rand(-1.5, 1.5),
        });
      }
    }
    if (pts.length >= 24) return pts;
  }
  const pts: Vec2[] = [];
  const rx = 55, ry = 85;
  for (let i = 0; i < 180; i++) {
    const a = rand(0, Math.PI * 2);
    const r = Math.sqrt(Math.random());
    pts.push({
      x: fallback.x + Math.cos(a) * rx * r,
      y: fallback.y + Math.sin(a) * ry * r - 8,
    });
  }
  return pts;
}

function disintegrateSilhouette(target: Vec2, enemyId?: string): void {
  const pts = sampleSilhouettePoints(enemyId, target);
  const cx = pts.reduce((a, p) => a + p.x, 0) / pts.length;
  const cy = pts.reduce((a, p) => a + p.y, 0) / pts.length;

  const charge: ParticleSpawn[] = [];
  for (const p of pts) {
    charge.push({
      x: p.x, y: p.y,
      vx: rand(-0.012, 0.012), vy: rand(-0.018, 0.008),
      size: px('mote'),
      color: pickColor([...PAL.voidAcid, ...PAL.voidCore]),
      lifetime: rand(220, 340), fadeOut: 110,
    });
  }
  for (let i = 0; i < 8; i++) {
    charge.push({
      x: cx + rand(-12, 12), y: cy + rand(-16, 16),
      size: px('flash'), color: pickColor(PAL.voidDark),
      lifetime: rand(90, 140), fadeOut: 80,
    });
  }
  particles.emit(charge);

  setTimeout(() => {
    const boom: ParticleSpawn[] = [];
    for (const p of pts) {
      const dx = p.x - cx, dy = p.y - cy;
      const len = Math.hypot(dx, dy) || 1;
      const nx = dx / len, ny = dy / len;
      const speed = rand(0.5, 1.6) * S * 0.55;
      boom.push({
        x: p.x, y: p.y,
        vx: nx * speed + rand(-0.08, 0.08),
        vy: ny * speed + rand(-0.08, 0.08),
        size: px('mote'),
        color: pickColor([...PAL.voidAcid, ...PAL.voidCore]),
        lifetime: rand(500, 1000), drag: 0.002,
      });
      if (Math.random() < 0.35) {
        boom.push({
          x: p.x, y: p.y,
          vx: nx * speed * 0.55, vy: ny * speed * 0.55,
          size: px('chunk'), color: pickColor(PAL.voidDark),
          lifetime: rand(400, 780), fadeOut: 380,
        });
      }
    }
    for (let i = 0; i < 10; i++) {
      const a = rand(0, Math.PI * 2), speed = rand(0.18, 0.55);
      boom.push({
        x: cx, y: cy,
        vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
        size: px('flash'), color: pickColor(PAL.voidCore),
        lifetime: rand(80, 140), fadeOut: 70,
      });
    }
    particles.emit(boom);
  }, 110);

  setTimeout(() => {
    const ash: ParticleSpawn[] = [];
    for (let i = 0; i < 100; i++) {
      const p = pts[Math.floor(Math.random() * pts.length)]!;
      ash.push({
        x: p.x + rand(-3, 3), y: p.y + rand(-3, 3),
        vx: rand(-0.03, 0.03), vy: rand(-0.16, -0.03), ay: -0.00005,
        size: px('spark'),
        color: pickColor([...PAL.voidAcid, ...PAL.voidDark, '#fff']),
        lifetime: rand(800, 1500), fadeOut: 700,
      });
    }
    particles.emit(ash);
  }, 280);
}

/** Ice nova: dominant expanding ring; soft shatter on each target. */
function novaIce(targets: Vec2[]): void {
  const v = viewportRect();
  const c = { x: v.x + v.w / 2, y: v.y + v.h * 0.5 };
  const ring: ParticleSpawn[] = [];
  for (let i = 0; i < 260; i++) {
    const a = rand(0, Math.PI * 2), speed = rand(1.2, 2.6) * S * 0.5;
    ring.push({
      x: c.x, y: c.y,
      vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
      size: px(Math.random() < 0.7 ? 'spark' : 'mote'),
      color: pickColor(PAL.frost), lifetime: rand(520, 950), drag: 0.001,
    });
  }
  for (let i = 0; i < 56; i++) {
    const a = (i / 56) * Math.PI * 2;
    ring.push({
      x: c.x + Math.cos(a) * 18, y: c.y + Math.sin(a) * 18,
      vx: Math.cos(a) * 1.8, vy: Math.sin(a) * 1.8,
      size: px('spark'), color: pickColor(PAL.frostCore),
      lifetime: rand(450, 780), drag: 0.0008,
    });
  }
  particles.emit(ring);
  for (const t of targets) impactFrost(t, true);
}

/** Meteor: sky plunge + rock debris (distinct from fireball bloom). */
function meteorRain(targets: Vec2[]): void {
  const vp = viewportRect();
  for (const t of targets) {
    const top = { x: t.x + rand(-40, 40), y: vp.y - 10 };
    projectilePerspective(top, t, 520, [...PAL.fireCore, ...PAL.fireFlame, ...PAL.rock], 20, () => {
      burstFire(t, 0.85);
      const debris: ParticleSpawn[] = [];
      for (let i = 0; i < 70; i++) {
        const a = rand(-Math.PI, 0), speed = rand(0.4, 1.35) * S * 0.55;
        debris.push({
          x: t.x, y: t.y,
          vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, ay: 0.0018,
          size: px('chunk'), color: pickColor(PAL.rock),
          lifetime: rand(600, 1150), drag: 0.001,
        });
      }
      for (let i = 0; i < 8; i++) {
        debris.push({
          x: t.x + rand(-10, 10), y: t.y + rand(-10, 10),
          vx: rand(-0.12, 0.12), vy: rand(-0.22, -0.05),
          size: px('flash'), color: pickColor(PAL.fireCore),
          lifetime: rand(80, 140), fadeOut: 70,
        });
      }
      particles.emit(debris);
    }, { lobbed: false });
  }
}

// ── Ally auras ────────────────────────────────────────────────────────────────

function auraHeal(target: Vec2, scale = 1): void {
  const burst: ParticleSpawn[] = [];
  const radiusX = 140 * scale, radiusY = 170 * scale;
  for (let i = 0; i < 150 * scale; i++) {
    const ang = rand(-Math.PI * 0.95, -Math.PI * 0.05);
    const sx = target.x + Math.cos(ang) * rand(28, radiusX);
    const sy = target.y + Math.sin(ang) * rand(28, radiusY);
    burst.push({
      x: sx, y: sy,
      vx: (target.x - sx) * 0.0015 + rand(-0.06, 0.06),
      vy: rand(0.06, 0.2),
      size: px('mote'), color: pickColor(PAL.heal),
      lifetime: rand(850, 1500), fadeOut: 650,
    });
  }
  for (let i = 0; i < 65; i++) {
    const ang = rand(0, Math.PI * 2), r = rand(70, 120);
    burst.push({
      x: target.x + Math.cos(ang) * r, y: target.y + Math.sin(ang) * r,
      vx: Math.cos(ang) * rand(-0.06, 0.03), vy: Math.sin(ang) * rand(-0.09, -0.02),
      size: px('spark'), color: pickColor(PAL.heal), lifetime: rand(650, 1200),
    });
  }
  particles.emit(burst);
  setTimeout(() => {
    const wave: ParticleSpawn[] = [];
    for (let i = 0; i < 70; i++) {
      const ang = rand(0, Math.PI * 2), r = rand(0, 80);
      wave.push({
        x: target.x + Math.cos(ang) * r, y: target.y + Math.sin(ang) * r,
        vx: rand(-0.06, 0.06), vy: rand(-0.1, 0.05),
        size: px('spark'), color: pickColor(PAL.heal), lifetime: rand(450, 900),
      });
    }
    particles.emit(wave);
  }, 260);
}

function auraBless(target: Vec2): void {
  const b: ParticleSpawn[] = [];
  for (let i = 0; i < 90; i++) {
    b.push({
      x: target.x + rand(-60, 60), y: target.y + rand(-12, 75),
      vx: rand(-0.04, 0.04), vy: rand(-0.16, -0.04),
      size: px('mote'), color: pickColor(PAL.bless),
      lifetime: rand(750, 1400), fadeOut: 650,
    });
  }
  for (let i = 0; i < 60; i++) {
    const a = rand(0, Math.PI * 2), r = rand(48, 80);
    b.push({
      x: target.x + Math.cos(a) * r, y: target.y + Math.sin(a) * r * 0.7,
      vx: 0, vy: rand(-0.06, -0.015),
      size: px('spark'), color: pickColor(PAL.bless),
      lifetime: rand(600, 1100), fadeOut: 480,
    });
  }
  particles.emit(b);
}

function auraShield(target: Vec2): void {
  const b: ParticleSpawn[] = [];
  for (let i = 0; i < 85; i++) {
    const a = lerp(Math.PI * 1.15, -Math.PI * 0.15, i / 85);
    const r = 82;
    b.push({
      x: target.x + Math.cos(a) * r, y: target.y + Math.sin(a) * r * 0.85,
      vx: Math.cos(a) * 0.025, vy: Math.sin(a) * 0.025,
      size: px('mote'), color: pickColor(PAL.ward),
      lifetime: rand(700, 1200), fadeOut: 580,
    });
  }
  for (let i = 0; i < 55; i++) {
    const a = rand(0, Math.PI * 2), r = rand(0, 70);
    b.push({
      x: target.x + Math.cos(a) * r, y: target.y + Math.sin(a) * r * 0.85,
      vx: rand(-0.04, 0.04), vy: rand(-0.05, 0.02),
      size: px('spark'), color: pickColor(PAL.ward), lifetime: rand(480, 950),
    });
  }
  particles.emit(b);
}

function auraSanctuary(target: Vec2): void {
  const b: ParticleSpawn[] = [];
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const bx = target.x + Math.cos(a) * 72;
    const by = target.y + Math.sin(a) * 42;
    for (let s = 0; s < 16; s++) {
      b.push({
        x: bx + rand(-3, 3), y: by - s * 7 + rand(-2, 2),
        vx: rand(-0.015, 0.015), vy: rand(-0.05, -0.015),
        size: px('mote'), color: pickColor(PAL.bless),
        lifetime: rand(700, 1300), fadeOut: 580,
      });
    }
  }
  for (let i = 0; i < 90; i++) {
    const a = rand(0, Math.PI * 2), r = rand(58, 90);
    b.push({
      x: target.x + Math.cos(a) * r, y: target.y + Math.sin(a) * r * 0.55,
      vx: Math.cos(a) * 0.025, vy: rand(-0.07, -0.015),
      size: px('spark'), color: pickColor([...PAL.holy, ...PAL.bless]),
      lifetime: rand(750, 1300), fadeOut: 650,
    });
  }
  for (let i = 0; i < 45; i++) {
    const a = rand(0, Math.PI * 2), r = rand(0, 48);
    b.push({
      x: target.x + Math.cos(a) * r, y: target.y + Math.sin(a) * r * 0.7,
      vx: rand(-0.025, 0.025), vy: rand(-0.05, 0.025),
      size: px('mote'), color: pickColor(PAL.holy), lifetime: rand(480, 950),
    });
  }
  particles.emit(b);
}

function prayerOfHealing(heroes: Vec2[]): void {
  if (heroes.length === 0) return;
  const c = centroid(heroes);
  const pulse: ParticleSpawn[] = [];
  for (let i = 0; i < 120; i++) {
    const a = rand(0, Math.PI * 2), speed = rand(0.22, 0.75);
    pulse.push({
      x: c.x, y: c.y,
      vx: Math.cos(a) * speed, vy: Math.sin(a) * speed * 0.7,
      size: px('mote'), color: pickColor(PAL.heal),
      lifetime: rand(450, 900), drag: 0.002,
    });
  }
  particles.emit(pulse);
  for (const h of heroes) {
    const steps = 16;
    const ray: ParticleSpawn[] = [];
    for (let s = 0; s <= steps; s++) {
      const u = s / steps;
      ray.push({
        x: lerp(c.x, h.x, u) + rand(-2, 2),
        y: lerp(c.y, h.y, u) + rand(-2, 2),
        size: px('spark'), color: pickColor(PAL.heal),
        lifetime: rand(240, 440), fadeOut: 180,
      });
    }
    particles.emit(ray);
    auraHeal(h, 0.85);
  }
}

function auraRevive(target: Vec2): void {
  const vp = viewportRect();
  const b: ParticleSpawn[] = [];
  const colH = Math.min(vp.h * 0.45, Math.max(40, target.y - vp.y));
  for (let i = 0; i < 110; i++) {
    b.push({
      x: target.x + rand(-14, 14), y: target.y - Math.random() * colH,
      vx: rand(-0.03, 0.03), vy: rand(-0.05, 0.02),
      size: px('mote'), color: pickColor(PAL.holy),
      lifetime: rand(550, 1200), fadeOut: 550,
    });
  }
  for (let i = 0; i < 90; i++) {
    const a = rand(0, Math.PI * 2), speed = rand(0.18, 0.65);
    b.push({
      x: target.x, y: target.y,
      vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
      size: px('spark'), color: pickColor(PAL.holy),
      lifetime: rand(450, 900), drag: 0.002,
    });
  }
  for (let i = 0; i < 8; i++) {
    b.push({
      x: target.x + rand(-6, 6), y: target.y + rand(-6, 6),
      size: px('flash'), color: pickColor(PAL.holyRay),
      lifetime: rand(80, 130), fadeOut: 70,
    });
  }
  particles.emit(b);
  setTimeout(() => {
    const ring: ParticleSpawn[] = [];
    for (let i = 0; i < 70; i++) {
      const a = rand(0, Math.PI * 2), r = rand(0, 55);
      ring.push({
        x: target.x + Math.cos(a) * r, y: target.y + Math.sin(a) * r,
        vx: rand(-0.04, 0.04), vy: rand(-0.08, 0.03),
        size: px('spark'), color: pickColor(PAL.bless), lifetime: rand(450, 900),
      });
    }
    particles.emit(ring);
  }, 260);
}

// ── Dispatch ───────────────────────────────────────────────────────────────

const SPELL_PROJECTILE_MS: Record<SpellId, number> = {
  'magic-arrow': 360,
  'frost-shard': 360,
  fireball: 420,
  lightning: 0,
  'venom-bolt': 380,
  'ice-nova': 0,
  'arcane-blast': 300,
  'chain-lightning': 0,
  meteor: 520,
  disintegrate: 320,
  'cure-light-wounds': 0,
  bless: 0,
  smite: 300,
  'cure-wounds': 0,
  'shield-of-faith': 0,
  'holy-bolt': 340,
  'prayer-of-healing': 0,
  sanctuary: 0,
  'greater-heal': 0,
  resurrection: 0,
};
export function getSpellProjectileMs(spellId: string): number {
  return (SPELL_PROJECTILE_MS as Record<string, number>)[spellId] ?? 0;
}

const SPELL_LIGHT: Record<SpellId, { r: number; g: number; b: number; radius: number }> = {
  'magic-arrow': { r: 180, g: 80, b: 255, radius: 5.0 },
  'frost-shard': { r: 150, g: 210, b: 255, radius: 5.2 },
  fireball: { r: 255, g: 110, b: 20, radius: 8.0 },
  lightning: { r: 140, g: 210, b: 255, radius: 6.2 },
  'venom-bolt': { r: 120, g: 220, b: 70, radius: 5.0 },
  'ice-nova': { r: 170, g: 220, b: 255, radius: 7.5 },
  'arcane-blast': { r: 210, g: 90, b: 255, radius: 6.8 },
  'chain-lightning': { r: 150, g: 215, b: 255, radius: 7.2 },
  meteor: { r: 255, g: 120, b: 30, radius: 8.5 },
  disintegrate: { r: 160, g: 255, b: 80, radius: 9.0 },
  'cure-light-wounds': { r: 150, g: 230, b: 130, radius: 5.0 },
  bless: { r: 255, g: 220, b: 120, radius: 5.0 },
  smite: { r: 255, g: 225, b: 130, radius: 7.5 },
  'cure-wounds': { r: 150, g: 230, b: 130, radius: 5.5 },
  'shield-of-faith': { r: 180, g: 220, b: 255, radius: 5.5 },
  'holy-bolt': { r: 255, g: 225, b: 140, radius: 6.0 },
  'prayer-of-healing': { r: 150, g: 230, b: 130, radius: 6.2 },
  sanctuary: { r: 200, g: 220, b: 255, radius: 6.8 },
  'greater-heal': { r: 160, g: 240, b: 140, radius: 6.2 },
  resurrection: { r: 255, g: 240, b: 200, radius: 7.5 },
};
export function spellLight(spellId: string): { r: number; g: number; b: number; radius: number } {
  return (SPELL_LIGHT as Record<string, { r: number; g: number; b: number; radius: number }>)[spellId]
    ?? { r: 200, g: 200, b: 255, radius: 3.5 };
}

interface PlayOpts {
  enemyPositions?: Vec2[];
  enemyIds?: string[];
  heroPositions?: Vec2[];
  origin?: Vec2;
}

export function playSpellVfx(spellId: SpellId, opts: PlayOpts): void {
  const enemies = opts.enemyPositions ?? [];
  const enemyIds = opts.enemyIds ?? [];
  const heroes = opts.heroPositions ?? [];
  const origin = opts.origin;

  switch (spellId) {
    case 'magic-arrow':
      for (const p of enemies) projectile(PAL.arcane, origin, p, 360, () => impactArcane(p));
      break;
    case 'frost-shard':
      for (const p of enemies) projectile(PAL.frost, origin, p, 360, () => impactFrost(p));
      break;
    case 'fireball':
      if (enemies.length) {
        projectile(
          [...PAL.fireCore, ...PAL.fireFlame],
          origin,
          centroid(enemies),
          420,
          () => fireExplosion(enemies),
          { lobbed: true, density: 22 },
        );
      }
      break;
    case 'lightning':
      casterSpark(origin, PAL.stormGlow);
      for (const p of enemies) impactLightning(p, true);
      break;
    case 'venom-bolt':
      for (const p of enemies) projectile(PAL.poison, origin, p, 380, () => impactPoison(p));
      break;
    case 'ice-nova':
      casterSpark(origin, PAL.frost);
      novaIce(enemies);
      break;
    case 'arcane-blast':
      for (const p of enemies) {
        projectile([...PAL.arcane, ...PAL.arcaneCore, ...PAL.voidDark], origin, p, 300, () => impactArcaneVoid(p));
      }
      break;
    case 'chain-lightning':
      casterSpark(origin, PAL.stormGlow);
      if (enemies.length) {
        impactLightning(enemies[0]!, true);
        for (let i = 1; i < enemies.length; i++) {
          lightningArc(enemies[i - 1]!, enemies[i]!);
          impactLightning(enemies[i]!, false);
        }
      }
      break;
    case 'meteor':
      casterSpark(origin, PAL.fireFlame);
      meteorRain(enemies);
      break;
    case 'disintegrate':
      casterSpark(origin, PAL.voidAcid);
      for (let i = 0; i < enemies.length; i++) {
        disintegrateSilhouette(enemies[i]!, enemyIds[i]);
      }
      break;

    case 'smite':
      for (const p of enemies) {
        projectile(PAL.holy, origin, p, 300, () => impactHoly(p, 'column'));
      }
      break;
    case 'holy-bolt':
      for (const p of enemies) {
        // Compact projectile (~0.9 scale vs smite) + small ground kiss.
        projectile(PAL.holy, origin, p, 340, () => impactHoly(p, 'bolt'), { density: 12 });
      }
      break;
    case 'cure-light-wounds':
      casterSpark(origin, PAL.heal);
      for (const p of heroes) auraHeal(p, 0.9);
      break;
    case 'cure-wounds':
      casterSpark(origin, PAL.heal);
      for (const p of heroes) auraHeal(p, 1.2);
      break;
    case 'greater-heal':
      casterSpark(origin, PAL.heal);
      for (const p of heroes) {
        auraHeal(p, 1.5);
        impactHoly(p, 'flash');
      }
      break;
    case 'prayer-of-healing':
      casterSpark(origin, PAL.heal);
      prayerOfHealing(heroes);
      break;
    case 'bless':
      casterSpark(origin, PAL.bless);
      for (const p of heroes) auraBless(p);
      break;
    case 'shield-of-faith':
      casterSpark(origin, PAL.ward);
      for (const p of heroes) auraShield(p);
      break;
    case 'sanctuary':
      casterSpark(origin, PAL.bless);
      for (const p of heroes) auraSanctuary(p);
      break;
    case 'resurrection':
      casterSpark(origin, PAL.holy);
      for (const p of heroes) auraRevive(p);
      break;
  }
}

function centroid(ps: Vec2[]): Vec2 {
  return {
    x: ps.reduce((a, p) => a + p.x, 0) / ps.length,
    y: ps.reduce((a, p) => a + p.y, 0) / ps.length,
  };
}

// ── Item / equip sparkles & position helpers ─────────────────────────────────

export function fireUseItemVfx(pos: Vec2, kind: 'heal-hp' | 'heal-mana'): void {
  const colors = kind === 'heal-mana'
    ? ['#5a8db5', '#6a92c8', '#a8d8ff', '#fff']
    : ['#5fb56a', '#82c882', '#b8e8a0', '#fff'];
  const burst: ParticleSpawn[] = [];
  for (let i = 0; i < 70; i++) {
    const a = rand(0, Math.PI * 2);
    const r = rand(0, 20);
    burst.push({
      x: pos.x + Math.cos(a) * r, y: pos.y + Math.sin(a) * r,
      vx: Math.cos(a) * rand(0.04, 0.14), vy: -rand(0.06, 0.22) + Math.sin(a) * 0.04,
      size: px('mote'), color: pickColor(colors),
      lifetime: rand(500, 900), fadeOut: 380,
    });
  }
  particles.emit(burst);
}

export function fireSummonVfx(pos: Vec2): void {
  const green = ['#7bd64a', '#4fa12a', '#9be86a', '#2e6a20'];
  const murk = ['#1a3a12', '#2a4a18', '#0e220a'];
  const b: ParticleSpawn[] = [];
  for (let i = 0; i < 90; i++) {
    const a = rand(0, Math.PI * 2), r = rand(0, 32);
    b.push({
      x: pos.x + Math.cos(a) * r, y: pos.y + rand(0, 28),
      vx: rand(-0.03, 0.03), vy: rand(-0.2, -0.05), ay: 0.0002,
      size: px('mote'), color: pickColor(green),
      lifetime: rand(550, 1200), fadeOut: 550,
    });
  }
  for (let i = 0; i < 40; i++) {
    b.push({
      x: pos.x + rand(-20, 20), y: pos.y + rand(-8, 22),
      vx: rand(-0.03, 0.03), vy: rand(-0.07, 0.02),
      size: px('spark'), color: pickColor(murk),
      lifetime: rand(650, 1200), fadeOut: 600,
    });
  }
  particles.emit(b);
  setTimeout(() => {
    const ring: ParticleSpawn[] = [];
    for (let i = 0; i < 55; i++) {
      const a = rand(0, Math.PI * 2), r = rand(0, 40);
      ring.push({
        x: pos.x + Math.cos(a) * r, y: pos.y + Math.sin(a) * r * 0.5,
        vx: Math.cos(a) * 0.05, vy: -rand(0.02, 0.09),
        size: px('spark'), color: pickColor(green), lifetime: rand(360, 700),
      });
    }
    particles.emit(ring);
  }, 120);
}

export function fireEquipVfx(pos: Vec2): void {
  const colors = ['#ffd76b', '#fff0b8', '#fff', '#c0c0c0'];
  const burst: ParticleSpawn[] = [];
  for (let i = 0; i < 55; i++) {
    const a = rand(0, Math.PI * 2);
    const speed = rand(0.12, 0.4);
    burst.push({
      x: pos.x, y: pos.y,
      vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
      size: px('spark'), color: pickColor(colors),
      lifetime: rand(380, 700), drag: 0.004,
    });
  }
  particles.emit(burst);
}

export function heroPortraitPos(heroId: string): Vec2 {
  const el = document.querySelector(`.party-hud .member-card[data-hero-id="${heroId}"] .member-frame`);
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

export function enemyVfxPos(fracX: number): Vec2 {
  const v = viewportRect();
  return { x: v.x + fracX * v.w, y: v.y + v.h * 0.5 };
}
