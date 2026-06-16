/**
 * Per-spell particle VFX, in the game's painterly pixel-particle style.
 *
 * Each spell has its own look. Mage spells run cold/elemental palettes
 * (arcane violet, frost cyan, fire orange, venom green, storm white-blue);
 * cleric spells share a warm identity — gold for holy strikes, green for
 * healing, gold-cyan for wards. The dispatcher `playSpellVfx` picks the right
 * delivery (projectile / bolt / beam / rain / nova / aura) and impact for the
 * cast.
 *
 * Scale & density are tuned to match the original four effects so nothing
 * feels heavier or lighter than the rest.
 */
import { particles, rand, lerp, pickColor, type ParticleSpawn } from '../engine/particles';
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
  acid:       ['#aaff7a', '#7be04a', '#dfffb8', '#fff'],
  holy:       ['#ffe9a0', '#ffd76b', '#fff6d8', '#fff'],
  holyRay:    ['#fff', '#fff2c0'],
  heal:       ['#5fb56a', '#82c882', '#b8e8a0', '#fff', '#e8ffc0'],
  bless:      ['#ffe9a0', '#ffd76b', '#fff', '#f0c860'],
  ward:       ['#bfe8ff', '#7fc8ff', '#ffe9a0', '#fff'],
  rock:       ['#6a5240', '#4a3828', '#3a2a1c'],
};

// ── Generic projectile ─────────────────────────────────────────────────────

/** Perspective projectile: flies from `origin` to `target`, scaling particle
 *  size large→small to fake depth, then calls `onImpact`. */
function projectilePerspective(
  origin: Vec2,
  target: Vec2,
  durationMs: number,
  colors: readonly string[],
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
    const sizeScale = lerp(2.4, 0.5, eased);
    const density = Math.max(6, Math.floor(baseDensity * 1.4 * sizeScale));
    const trail: ParticleSpawn[] = [];
    for (let i = 0; i < density; i++) {
      trail.push({
        x: x + rand(-8, 8) * sizeScale,
        y: y + rand(-8, 8) * sizeScale,
        vx: rand(-0.05, 0.05), vy: rand(-0.05, 0.05),
        size: rand(5, 12) * sizeScale,
        color: pickColor(colors as string[]),
        lifetime: rand(180, 400) * Math.max(0.3, sizeScale),
        fadeOut: 130,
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
): void {
  projectilePerspective(origin ?? casterOrigin(), target, ms, pal, 14, onImpact);
}

// ── Impacts ──────────────────────────────────────────────────────────────────

/** Arcane punch-through: a forward cone + bright core + sideways arc, aimed
 *  along the travel direction. `scale` grows the whole burst (arcane-blast). */
function impactArcane(pos: Vec2, scale = 1): void {
  const origin = casterOrigin();
  const dx = pos.x - origin.x, dy = pos.y - origin.y;
  const dl = Math.hypot(dx, dy) || 1;
  const fx = dx / dl, fy = dy / dl;
  const px = -fy, py = fx;
  const burst: ParticleSpawn[] = [];
  for (let i = 0; i < 150 * scale; i++) {
    const speed = rand(0.2, 0.78) * scale;
    const spread = rand(-0.55, 0.55);
    const ca = Math.cos(spread), sa = Math.sin(spread);
    burst.push({
      x: pos.x + rand(-9, 9), y: pos.y + rand(-9, 9),
      vx: (fx * ca - fy * sa) * speed + rand(-0.04, 0.04),
      vy: (fy * ca + fx * sa) * speed + rand(-0.04, 0.04),
      size: rand(6, 13) * scale, color: pickColor(PAL.arcane),
      lifetime: rand(480, 900), drag: 0.002,
    });
  }
  for (let i = 0; i < 75 * scale; i++) {
    burst.push({
      x: pos.x + rand(-10, 10), y: pos.y + rand(-10, 10),
      vx: rand(-0.14, 0.14), vy: rand(-0.14, 0.14),
      size: rand(8, 17) * scale, color: pickColor(PAL.arcaneCore),
      lifetime: rand(160, 350), fadeOut: 140,
    });
  }
  for (let i = 0; i < 90 * scale; i++) {
    const side = Math.random() > 0.5 ? 1 : -1;
    const speed = rand(0.14, 0.48) * scale;
    burst.push({
      x: pos.x, y: pos.y,
      vx: px * side * speed + fx * rand(0.02, 0.12),
      vy: py * side * speed + fy * rand(0.02, 0.12),
      size: rand(5, 9) * scale, color: pickColor(PAL.arcane),
      lifetime: rand(380, 720), drag: 0.001,
    });
  }
  particles.emit(burst);
}

/** Single fireball burst (core + flame + smoke). */
function burstFire(t: Vec2): void {
  const burst: ParticleSpawn[] = [];
  for (let i = 0; i < 140; i++) {
    const a = rand(0, Math.PI * 2), speed = rand(0.28, 0.85);
    burst.push({
      x: t.x + rand(-12, 12), y: t.y + rand(-12, 12),
      vx: Math.cos(a) * speed + rand(-0.08, 0.08), vy: Math.sin(a) * speed + rand(-0.08, 0.08),
      size: rand(7, 15), color: pickColor(PAL.fireCore), lifetime: rand(500, 820), drag: 0.0025,
    });
  }
  for (let i = 0; i < 240; i++) {
    const a = rand(0, Math.PI * 2), speed = rand(0.16, 0.62);
    burst.push({
      x: t.x + rand(-32, 32), y: t.y + rand(-26, 26),
      vx: Math.cos(a) * speed + rand(-0.08, 0.08), vy: Math.sin(a) * speed - 0.08 + rand(-0.05, 0.05),
      ay: -0.0002, size: rand(6, 14), color: pickColor(PAL.fireFlame), lifetime: rand(800, 1400), drag: 0.003,
    });
  }
  for (let i = 0; i < 90; i++) {
    burst.push({
      x: t.x + rand(-64, 64), y: t.y + rand(-32, 32),
      vx: rand(-0.08, 0.08), vy: rand(-0.18, -0.04),
      size: rand(7, 12), color: pickColor(PAL.fireSmoke), lifetime: rand(1300, 2200), fadeOut: 900,
    });
  }
  particles.emit(burst);
}

/** Fire explosion over one or more targets, with a centroid shockwave +
 *  lingering afterburn embers. */
function fireExplosion(targets: Vec2[]): void {
  if (targets.length === 0) return;
  for (const t of targets) burstFire(t);
  const centroid = {
    x: targets.reduce((a, t) => a + t.x, 0) / targets.length,
    y: targets.reduce((a, t) => a + t.y, 0) / targets.length,
  };
  const wave: ParticleSpawn[] = [];
  for (let i = 0; i < 300; i++) {
    const a = rand(0, Math.PI * 2), speed = rand(0.6, 1.5);
    wave.push({
      x: centroid.x + rand(-14, 14), y: centroid.y + rand(-14, 14),
      vx: Math.cos(a) * speed + rand(-0.06, 0.06), vy: Math.sin(a) * speed + rand(-0.06, 0.06),
      size: rand(6, 11), color: pickColor([...PAL.fireCore, ...PAL.fireFlame]), lifetime: rand(600, 980), drag: 0.001,
    });
  }
  particles.emit(wave);
  let tick = 0;
  const id = setInterval(() => {
    if (++tick > 12) { clearInterval(id); return; }
    const embers: ParticleSpawn[] = [];
    for (let i = 0; i < 20; i++) {
      embers.push({
        x: centroid.x + rand(-70, 70), y: centroid.y + rand(-40, 40),
        vx: rand(-0.05, 0.05), vy: rand(-0.12, -0.03), ay: -0.00008,
        size: rand(3, 7), color: pickColor(PAL.fireFlame), lifetime: rand(700, 1400), fadeOut: 600,
      });
    }
    particles.emit(embers);
  }, 140);
}

/** Frost shatter: angular shards fly out + soft mist + radial ice spikes. */
function impactFrost(pos: Vec2): void {
  const b: ParticleSpawn[] = [];
  for (let i = 0; i < 130; i++) {
    const a = rand(0, Math.PI * 2), speed = rand(0.3, 1.05);
    b.push({
      x: pos.x + rand(-6, 6), y: pos.y + rand(-6, 6),
      vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, ay: 0.0006,
      size: rand(3, 7), color: pickColor(PAL.frost), lifetime: rand(400, 820), drag: 0.003,
    });
  }
  for (let i = 0; i < 70; i++) {
    b.push({
      x: pos.x + rand(-28, 28), y: pos.y + rand(-22, 22),
      vx: rand(-0.04, 0.04), vy: rand(-0.1, -0.02),
      size: rand(5, 10), color: pickColor(PAL.frost), lifetime: rand(700, 1300), fadeOut: 600,
    });
  }
  // Radial ice spikes — short straight lines of bright particles.
  for (let k = 0; k < 7; k++) {
    const ang = (k / 7) * Math.PI * 2 + rand(-0.2, 0.2);
    for (let s = 0; s <= 11; s++) {
      const r = s * 4.5;
      b.push({
        x: pos.x + Math.cos(ang) * r, y: pos.y + Math.sin(ang) * r,
        size: rand(2, 5), color: pickColor(PAL.frostCore), lifetime: rand(280, 520), fadeOut: 220,
      });
    }
  }
  particles.emit(b);
}

/** Venom splash: a bubbling green cloud, dripping spatter, and lingering fumes. */
function impactPoison(pos: Vec2): void {
  const b: ParticleSpawn[] = [];
  for (let i = 0; i < 120; i++) {
    const a = rand(0, Math.PI * 2), r = rand(0, 26);
    b.push({
      x: pos.x + Math.cos(a) * r, y: pos.y + Math.sin(a) * r,
      vx: rand(-0.05, 0.05), vy: rand(-0.07, 0.02),
      size: rand(5, 12), color: pickColor(PAL.poison), lifetime: rand(900, 1700), fadeOut: 700, drag: 0.002,
    });
  }
  for (let i = 0; i < 50; i++) {
    b.push({
      x: pos.x + rand(-24, 24), y: pos.y + rand(-6, 6),
      vx: rand(-0.04, 0.04), vy: rand(0.06, 0.2), ay: 0.0006,
      size: rand(3, 6), color: pickColor(PAL.poisonDark), lifetime: rand(600, 1100),
    });
  }
  particles.emit(b);
  let tick = 0;
  const id = setInterval(() => {
    if (++tick > 10) { clearInterval(id); return; }
    const fumes: ParticleSpawn[] = [];
    for (let i = 0; i < 14; i++) {
      fumes.push({
        x: pos.x + rand(-30, 30), y: pos.y + rand(-10, 20),
        vx: rand(-0.03, 0.03), vy: rand(-0.1, -0.02),
        size: rand(3, 7), color: pickColor(PAL.poison), lifetime: rand(700, 1300), fadeOut: 600,
      });
    }
    particles.emit(fumes);
  }, 130);
}

/** Lightning strike from above: zig-zag bolt + forks + crackling sparks. */
function impactLightning(pos: Vec2): void {
  const vp = viewportRect();
  const topFlash: ParticleSpawn[] = [];
  for (let i = 0; i < 50; i++) {
    topFlash.push({
      x: vp.x + rand(0, vp.w), y: vp.y + rand(0, vp.h * 0.15),
      vx: rand(-0.02, 0.02), vy: rand(0.01, 0.04),
      size: rand(8, 18), color: pickColor(['#fff', '#fff', '#fffbe0']), lifetime: rand(60, 130), fadeOut: 90,
    });
  }
  particles.emit(topFlash);
  const top = { x: pos.x + rand(-30, 30), y: vp.y };
  const segments = 10;
  let prev = top;
  const stamp: ParticleSpawn[] = [];
  for (let i = 1; i <= segments; i++) {
    const t = i / segments;
    const bx = lerp(top.x, pos.x, t) + (i < segments ? rand(-55, 55) : 0);
    const by = lerp(top.y, pos.y, t);
    const dx = bx - prev.x, dy = by - prev.y;
    const len = Math.hypot(dx, dy);
    const steps = Math.max(14, Math.floor(len / 3));
    for (let s = 0; s <= steps; s++) {
      const u = s / steps;
      const x = prev.x + dx * u, y = prev.y + dy * u;
      for (let k = 0; k < 4; k++) stamp.push({ x: x + rand(-3, 3), y: y + rand(-3, 3), size: rand(4, 8), color: pickColor(PAL.stormCore), lifetime: rand(240, 420) });
      for (let k = 0; k < 4; k++) stamp.push({ x: x + rand(-11, 11), y: y + rand(-11, 11), size: rand(3, 6), color: pickColor(PAL.stormGlow), lifetime: rand(360, 580) });
    }
    if (i > 1 && i < segments && Math.random() < 0.5) {
      const flen = rand(35, 75);
      const fa = Math.atan2(dy, dx) + rand(-1, 1);
      const fx = bx + Math.cos(fa) * flen, fy = by + Math.sin(fa) * flen;
      for (let s = 0; s <= 12; s++) {
        const u = s / 12;
        stamp.push({ x: lerp(bx, fx, u), y: lerp(by, fy, u), size: rand(2, 4), color: pickColor(PAL.stormGlow), lifetime: rand(180, 300) });
      }
    }
    prev = { x: bx, y: by };
  }
  particles.emit(stamp);
  const burst: ParticleSpawn[] = [];
  for (let i = 0; i < 110; i++) {
    const a = rand(-Math.PI, 0), speed = rand(0.22, 0.58);
    burst.push({ x: pos.x + rand(-4, 4), y: pos.y + rand(-4, 4), vx: Math.cos(a) * speed + rand(-0.06, 0.06), vy: Math.sin(a) * speed + rand(-0.06, 0.06), ay: 0.001, size: rand(3, 6), color: pickColor([...PAL.stormCore, ...PAL.stormGlow]), lifetime: rand(450, 850), drag: 0.002 });
  }
  for (let i = 0; i < 80; i++) {
    const a = rand(0, Math.PI * 2), r = rand(0, 65);
    burst.push({ x: pos.x + Math.cos(a) * r, y: pos.y + Math.sin(a) * r, vx: Math.cos(a) * rand(-0.06, 0.03), vy: Math.sin(a) * rand(-0.08, -0.02), size: rand(4, 7), color: pickColor(PAL.stormGlow), lifetime: rand(650, 1100), fadeOut: 450 });
  }
  particles.emit(burst);
}

/** A bright crackling arc connecting two screen points (chain lightning). */
function lightningArc(a: Vec2, b: Vec2): void {
  const stamp: ParticleSpawn[] = [];
  const segs = 8;
  let prev = a;
  for (let i = 1; i <= segs; i++) {
    const t = i / segs;
    const jx = i < segs ? rand(-22, 22) : 0;
    const jy = i < segs ? rand(-22, 22) : 0;
    const cx = lerp(a.x, b.x, t) + jx;
    const cy = lerp(a.y, b.y, t) + jy;
    const dx = cx - prev.x, dy = cy - prev.y;
    const steps = Math.max(8, Math.floor(Math.hypot(dx, dy) / 4));
    for (let s = 0; s <= steps; s++) {
      const u = s / steps;
      const x = prev.x + dx * u, y = prev.y + dy * u;
      stamp.push({ x: x + rand(-2, 2), y: y + rand(-2, 2), size: rand(3, 6), color: pickColor(PAL.stormCore), lifetime: rand(200, 360) });
      stamp.push({ x: x + rand(-8, 8), y: y + rand(-8, 8), size: rand(2, 4), color: pickColor(PAL.stormGlow), lifetime: rand(300, 480) });
    }
    prev = { x: cx, y: cy };
  }
  particles.emit(stamp);
}

/** Holy beam from above: a gold light column, radiant rays, and a ground ring.
 *  `scale` grows the whole effect (smite is big, holy-bolt smaller). */
function impactHoly(pos: Vec2, scale = 1): void {
  const vp = viewportRect();
  const b: ParticleSpawn[] = [];
  // Light column from the top of the screen down to the target.
  const colH = pos.y - vp.y;
  const cols = Math.floor(120 * scale);
  for (let i = 0; i < cols; i++) {
    const u = Math.random();
    const y = vp.y + u * colH;
    const spread = lerp(6, 22, u) * scale; // widens toward the ground
    b.push({
      x: pos.x + rand(-spread, spread), y,
      vx: rand(-0.02, 0.02), vy: rand(0.02, 0.12),
      size: rand(4, 9) * scale, color: pickColor(PAL.holy), lifetime: rand(300, 620), fadeOut: 260,
    });
  }
  // Radiant rays bursting from the impact.
  for (let i = 0; i < 90 * scale; i++) {
    const a = rand(0, Math.PI * 2), speed = rand(0.2, 0.72) * scale;
    b.push({ x: pos.x, y: pos.y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, size: rand(4, 8) * scale, color: pickColor(PAL.holy), lifetime: rand(400, 820), drag: 0.002 });
  }
  // Ground ring shimmer.
  for (let i = 0; i < 60; i++) {
    const a = rand(0, Math.PI * 2), r = rand(40, 70) * scale;
    b.push({ x: pos.x + Math.cos(a) * r, y: pos.y + Math.sin(a) * r * 0.55, vx: Math.cos(a) * 0.03, vy: rand(-0.08, -0.02), size: rand(4, 7), color: pickColor(PAL.holyRay), lifetime: rand(600, 1100), fadeOut: 500 });
  }
  particles.emit(b);
}

/** Disintegration beam: a sustained green annihilation ray, then the target
 *  dissolves into rising motes. */
function beamDisintegrate(target: Vec2, origin?: Vec2): void {
  const o = origin ?? casterOrigin();
  let tick = 0;
  const id = setInterval(() => {
    if (++tick > 6) {
      clearInterval(id);
      const dissolve: ParticleSpawn[] = [];
      for (let i = 0; i < 150; i++) {
        dissolve.push({
          x: target.x + rand(-18, 18), y: target.y + rand(-22, 22),
          vx: rand(-0.04, 0.04), vy: rand(-0.12, -0.02), ay: -0.00006,
          size: rand(3, 7), color: pickColor(PAL.acid), lifetime: rand(700, 1400), fadeOut: 700,
        });
      }
      particles.emit(dissolve);
      return;
    }
    const beam: ParticleSpawn[] = [];
    const steps = 42;
    for (let s = 0; s <= steps; s++) {
      const u = s / steps;
      beam.push({
        x: lerp(o.x, target.x, u) + rand(-3, 3), y: lerp(o.y, target.y, u) + rand(-3, 3),
        size: rand(3, 7), color: pickColor(PAL.acid), lifetime: rand(120, 260),
      });
    }
    particles.emit(beam);
  }, 40);
}

/** Expanding frost nova ring from the centre of the fray + a shatter on each. */
function novaIce(targets: Vec2[]): void {
  const v = viewportRect();
  const c = { x: v.x + v.w / 2, y: v.y + v.h * 0.5 };
  const ring: ParticleSpawn[] = [];
  for (let i = 0; i < 260; i++) {
    const a = rand(0, Math.PI * 2), speed = rand(0.7, 1.6);
    ring.push({ x: c.x, y: c.y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, size: rand(4, 9), color: pickColor(PAL.frost), lifetime: rand(500, 900), drag: 0.001 });
  }
  particles.emit(ring);
  for (const t of targets) impactFrost(t);
}

/** Meteors plunging from the top of the screen onto each target. */
function meteorRain(targets: Vec2[]): void {
  const vp = viewportRect();
  for (const t of targets) {
    const top = { x: t.x + rand(-30, 30), y: vp.y - 10 };
    projectilePerspective(top, t, 520, [...PAL.fireCore, ...PAL.fireFlame, ...PAL.rock], 16, () => {
      burstFire(t);
      const debris: ParticleSpawn[] = [];
      for (let i = 0; i < 40; i++) {
        const a = rand(-Math.PI, 0), speed = rand(0.3, 0.9);
        debris.push({ x: t.x, y: t.y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, ay: 0.0016, size: rand(4, 9), color: pickColor(PAL.rock), lifetime: rand(600, 1100), drag: 0.001 });
      }
      particles.emit(debris);
    });
  }
}

// ── Ally auras ────────────────────────────────────────────────────────────────

/** Green healing waterfall (the classic), `scale` for stronger heals. */
function auraHeal(target: Vec2, scale = 1): void {
  const burst: ParticleSpawn[] = [];
  const radiusX = 90 * scale, radiusY = 120 * scale;
  for (let i = 0; i < 160 * scale; i++) {
    const ang = rand(-Math.PI * 0.95, -Math.PI * 0.05);
    const sx = target.x + Math.cos(ang) * rand(20, radiusX);
    const sy = target.y + Math.sin(ang) * rand(20, radiusY);
    burst.push({ x: sx, y: sy, vx: (target.x - sx) * 0.0015 + rand(-0.06, 0.06), vy: rand(0.05, 0.18), size: rand(3, 6) * scale, color: pickColor(PAL.heal), lifetime: rand(900, 1600), fadeOut: 700 });
  }
  for (let i = 0; i < 70; i++) {
    const ang = rand(0, Math.PI * 2), r = rand(50, 90);
    burst.push({ x: target.x + Math.cos(ang) * r, y: target.y + Math.sin(ang) * r, vx: Math.cos(ang) * rand(-0.06, 0.03), vy: Math.sin(ang) * rand(-0.08, -0.02), size: rand(3, 5), color: pickColor(PAL.heal), lifetime: rand(700, 1300) });
  }
  particles.emit(burst);
  setTimeout(() => {
    const wave: ParticleSpawn[] = [];
    for (let i = 0; i < 80; i++) {
      const ang = rand(0, Math.PI * 2), r = rand(0, 65);
      wave.push({ x: target.x + Math.cos(ang) * r, y: target.y + Math.sin(ang) * r, vx: rand(-0.06, 0.06), vy: rand(-0.1, 0.05), size: rand(3, 5), color: pickColor(PAL.heal), lifetime: rand(500, 1000) });
    }
    particles.emit(wave);
  }, 280);
}

/** Blessing: gold motes rising around the ally + a soft halo ring. */
function auraBless(target: Vec2): void {
  const b: ParticleSpawn[] = [];
  for (let i = 0; i < 90; i++) {
    b.push({ x: target.x + rand(-40, 40), y: target.y + rand(-10, 55), vx: rand(-0.03, 0.03), vy: rand(-0.12, -0.03), size: rand(3, 6), color: pickColor(PAL.bless), lifetime: rand(800, 1500), fadeOut: 700 });
  }
  for (let i = 0; i < 60; i++) {
    const a = rand(0, Math.PI * 2), r = rand(34, 56);
    b.push({ x: target.x + Math.cos(a) * r, y: target.y + Math.sin(a) * r * 0.7, vx: 0, vy: rand(-0.05, -0.01), size: rand(4, 7), color: pickColor(PAL.bless), lifetime: rand(600, 1100), fadeOut: 500 });
  }
  particles.emit(b);
}

/** Faith ward: a shimmering dome of gold-cyan motes arcing over the ally. */
function auraShield(target: Vec2): void {
  const b: ParticleSpawn[] = [];
  for (let i = 0; i < 80; i++) {
    const a = lerp(Math.PI * 1.15, -Math.PI * 0.15, i / 80);
    const r = 56;
    b.push({ x: target.x + Math.cos(a) * r, y: target.y + Math.sin(a) * r * 0.85, vx: Math.cos(a) * 0.02, vy: Math.sin(a) * 0.02, size: rand(4, 7), color: pickColor(PAL.ward), lifetime: rand(700, 1200), fadeOut: 600 });
  }
  for (let i = 0; i < 60; i++) {
    const a = rand(0, Math.PI * 2), r = rand(0, 50);
    b.push({ x: target.x + Math.cos(a) * r, y: target.y + Math.sin(a) * r * 0.85, vx: rand(-0.03, 0.03), vy: rand(-0.05, 0.02), size: rand(3, 6), color: pickColor(PAL.ward), lifetime: rand(500, 1000) });
  }
  particles.emit(b);
}

/** Resurrection: a towering white-gold column of light + a radiant rebirth burst. */
function auraRevive(target: Vec2): void {
  const vp = viewportRect();
  const b: ParticleSpawn[] = [];
  const colH = Math.min(vp.h * 0.45, target.y - vp.y);
  for (let i = 0; i < 130; i++) {
    b.push({ x: target.x + rand(-16, 16), y: target.y - Math.random() * colH, vx: rand(-0.03, 0.03), vy: rand(-0.06, 0.02), size: rand(4, 9), color: pickColor(PAL.holy), lifetime: rand(600, 1300), fadeOut: 600 });
  }
  for (let i = 0; i < 120; i++) {
    const a = rand(0, Math.PI * 2), speed = rand(0.2, 0.7);
    b.push({ x: target.x, y: target.y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, size: rand(4, 8), color: pickColor(PAL.holy), lifetime: rand(500, 1000), drag: 0.002 });
  }
  particles.emit(b);
  setTimeout(() => {
    const ring: ParticleSpawn[] = [];
    for (let i = 0; i < 90; i++) {
      const a = rand(0, Math.PI * 2), r = rand(0, 60);
      ring.push({ x: target.x + Math.cos(a) * r, y: target.y + Math.sin(a) * r, vx: rand(-0.05, 0.05), vy: rand(-0.1, 0.04), size: rand(3, 6), color: pickColor(PAL.bless), lifetime: rand(500, 1000) });
    }
    particles.emit(ring);
  }, 260);
}

// ── Dispatch ───────────────────────────────────────────────────────────────

/** Per-spell projectile travel time (ms). Damage application is synced to this
 *  in performHeroSpell so numbers land when the effect connects. 0 = instant. */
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
  disintegrate: 220,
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

/** World-space impact-light colour for a spell (drawn at the enemy's tile). */
const SPELL_LIGHT: Record<SpellId, { r: number; g: number; b: number; radius: number }> = {
  'magic-arrow': { r: 180, g: 80, b: 255, radius: 4.0 },
  'frost-shard': { r: 150, g: 210, b: 255, radius: 4.2 },
  fireball: { r: 255, g: 110, b: 20, radius: 6.5 },
  lightning: { r: 140, g: 210, b: 255, radius: 5.0 },
  'venom-bolt': { r: 120, g: 220, b: 70, radius: 4.0 },
  'ice-nova': { r: 170, g: 220, b: 255, radius: 6.0 },
  'arcane-blast': { r: 210, g: 90, b: 255, radius: 5.5 },
  'chain-lightning': { r: 150, g: 215, b: 255, radius: 6.0 },
  meteor: { r: 255, g: 120, b: 30, radius: 7.0 },
  disintegrate: { r: 150, g: 255, b: 90, radius: 6.0 },
  'cure-light-wounds': { r: 150, g: 230, b: 130, radius: 4.0 },
  bless: { r: 255, g: 220, b: 120, radius: 4.0 },
  smite: { r: 255, g: 225, b: 130, radius: 6.0 },
  'cure-wounds': { r: 150, g: 230, b: 130, radius: 4.5 },
  'shield-of-faith': { r: 180, g: 220, b: 255, radius: 4.5 },
  'holy-bolt': { r: 255, g: 225, b: 140, radius: 5.0 },
  'prayer-of-healing': { r: 150, g: 230, b: 130, radius: 5.0 },
  sanctuary: { r: 200, g: 220, b: 255, radius: 5.5 },
  'greater-heal': { r: 160, g: 240, b: 140, radius: 5.0 },
  resurrection: { r: 255, g: 240, b: 200, radius: 6.0 },
};
export function spellLight(spellId: string): { r: number; g: number; b: number; radius: number } {
  return (SPELL_LIGHT as Record<string, { r: number; g: number; b: number; radius: number }>)[spellId]
    ?? { r: 200, g: 200, b: 255, radius: 3.5 };
}

interface PlayOpts {
  enemyPositions?: Vec2[];
  heroPositions?: Vec2[];
  origin?: Vec2;
}

/** Fire the unique particle effect for a spell, given resolved screen
 *  positions of its enemy / hero targets. */
export function playSpellVfx(spellId: SpellId, opts: PlayOpts): void {
  const enemies = opts.enemyPositions ?? [];
  const heroes = opts.heroPositions ?? [];
  const origin = opts.origin;

  switch (spellId) {
    // ── Mage ──
    case 'magic-arrow':
      for (const p of enemies) projectile(PAL.arcane, origin, p, 360, (q) => impactArcane(q, 1));
      break;
    case 'frost-shard':
      for (const p of enemies) projectile(PAL.frost, origin, p, 360, (q) => impactFrost(q));
      break;
    case 'fireball':
      if (enemies.length) projectile([...PAL.fireCore, ...PAL.fireFlame], origin, centroid(enemies), 420, () => fireExplosion(enemies));
      break;
    case 'lightning':
      for (const p of enemies) impactLightning(p);
      break;
    case 'venom-bolt':
      for (const p of enemies) projectile(PAL.poison, origin, p, 380, (q) => impactPoison(q));
      break;
    case 'ice-nova':
      novaIce(enemies);
      break;
    case 'arcane-blast':
      for (const p of enemies) projectile([...PAL.arcane, ...PAL.arcaneCore], origin, p, 300, (q) => impactArcane(q, 1.6));
      break;
    case 'chain-lightning':
      if (enemies.length) {
        impactLightning(enemies[0]);
        for (let i = 1; i < enemies.length; i++) { lightningArc(enemies[i - 1], enemies[i]); sparkPop(enemies[i]); }
      }
      break;
    case 'meteor':
      meteorRain(enemies);
      break;
    case 'disintegrate':
      for (const p of enemies) beamDisintegrate(p, origin);
      break;

    // ── Cleric ──
    case 'smite':
      for (const p of enemies) projectile(PAL.holy, origin, p, 300, (q) => impactHoly(q, 1.4));
      break;
    case 'holy-bolt':
      for (const p of enemies) projectile(PAL.holy, origin, p, 340, (q) => impactHoly(q, 0.9));
      break;
    case 'cure-light-wounds':
      for (const p of heroes) auraHeal(p, 0.9);
      break;
    case 'cure-wounds':
      for (const p of heroes) auraHeal(p, 1.2);
      break;
    case 'greater-heal':
      for (const p of heroes) { auraHeal(p, 1.5); impactHoly(p, 0.7); }
      break;
    case 'prayer-of-healing':
      for (const p of heroes) auraHeal(p, 1);
      break;
    case 'bless':
      for (const p of heroes) auraBless(p);
      break;
    case 'shield-of-faith':
      for (const p of heroes) auraShield(p);
      break;
    case 'sanctuary':
      for (const p of heroes) auraShield(p);
      break;
    case 'resurrection':
      for (const p of heroes) auraRevive(p);
      break;
  }
}

function centroid(ps: Vec2[]): Vec2 {
  return { x: ps.reduce((a, p) => a + p.x, 0) / ps.length, y: ps.reduce((a, p) => a + p.y, 0) / ps.length };
}

/** Small electric pop (chain-lightning secondary hits). */
function sparkPop(pos: Vec2): void {
  const b: ParticleSpawn[] = [];
  for (let i = 0; i < 60; i++) {
    const a = rand(0, Math.PI * 2), speed = rand(0.2, 0.6);
    b.push({ x: pos.x, y: pos.y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, size: rand(3, 6), color: pickColor([...PAL.stormCore, ...PAL.stormGlow]), lifetime: rand(300, 600), drag: 0.002 });
  }
  particles.emit(b);
}

// ── Item / equip sparkles & position helpers (unchanged) ─────────────────────

/** Sparkle burst when a consumable is used (heal = green, mana = blue). */
export function fireUseItemVfx(pos: Vec2, kind: 'heal-hp' | 'heal-mana'): void {
  const colors = kind === 'heal-mana'
    ? ['#5a8db5', '#6a92c8', '#a8d8ff', '#fff']
    : ['#5fb56a', '#82c882', '#b8e8a0', '#fff'];
  const burst: ParticleSpawn[] = [];
  for (let i = 0; i < 90; i++) {
    const a = rand(0, Math.PI * 2);
    const r = rand(0, 22);
    burst.push({ x: pos.x + Math.cos(a) * r, y: pos.y + Math.sin(a) * r, vx: Math.cos(a) * rand(0.04, 0.16), vy: -rand(0.06, 0.26) + Math.sin(a) * 0.04, size: rand(4, 8), color: pickColor(colors), lifetime: rand(550, 1000), fadeOut: 420 });
  }
  particles.emit(burst);
}

/** Necrotic conjuring burst where a summoned skeleton claws its way up —
 *  rising green wisps, dark motes, and a ground pulse. */
export function fireSummonVfx(pos: Vec2): void {
  const green = ['#7bd64a', '#4fa12a', '#9be86a', '#2e6a20'];
  const murk = ['#1a3a12', '#2a4a18', '#0e220a'];
  const b: ParticleSpawn[] = [];
  for (let i = 0; i < 110; i++) {
    const a = rand(0, Math.PI * 2), r = rand(0, 34);
    b.push({
      x: pos.x + Math.cos(a) * r, y: pos.y + rand(0, 30),
      vx: rand(-0.03, 0.03), vy: rand(-0.22, -0.06), ay: 0.0002,
      size: rand(4, 9), color: pickColor(green), lifetime: rand(600, 1300), fadeOut: 600,
    });
  }
  for (let i = 0; i < 50; i++) {
    b.push({
      x: pos.x + rand(-22, 22), y: pos.y + rand(-10, 24),
      vx: rand(-0.04, 0.04), vy: rand(-0.08, 0.02),
      size: rand(3, 7), color: pickColor(murk), lifetime: rand(700, 1400), fadeOut: 700,
    });
  }
  particles.emit(b);
  setTimeout(() => {
    const ring: ParticleSpawn[] = [];
    for (let i = 0; i < 70; i++) {
      const a = rand(0, Math.PI * 2), r = rand(0, 42);
      ring.push({ x: pos.x + Math.cos(a) * r, y: pos.y + Math.sin(a) * r * 0.5, vx: Math.cos(a) * 0.05, vy: -rand(0.02, 0.1), size: rand(3, 6), color: pickColor(green), lifetime: rand(400, 800) });
    }
    particles.emit(ring);
  }, 120);
}

/** Radial burst out of an equipment slot when gear is equipped. */
export function fireEquipVfx(pos: Vec2): void {
  const colors = ['#ffd76b', '#fff0b8', '#fff', '#c0c0c0'];
  const burst: ParticleSpawn[] = [];
  for (let i = 0; i < 70; i++) {
    const a = rand(0, Math.PI * 2);
    const speed = rand(0.14, 0.46);
    burst.push({ x: pos.x, y: pos.y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, size: rand(4, 8), color: pickColor(colors), lifetime: rand(420, 780), drag: 0.004 });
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

/** VFX position from an enemy's projected horizontal fraction (0..1). */
export function enemyVfxPos(fracX: number): Vec2 {
  const v = viewportRect();
  return { x: v.x + fracX * v.w, y: v.y + v.h * 0.5 };
}
