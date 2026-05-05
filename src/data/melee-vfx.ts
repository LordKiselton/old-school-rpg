/**
 * Melee attack VFX. Class-specific particle bursts. Slashes are curved
 * arcs (parabolic) — knight wide diagonal sweep, rogue rapid quick-cuts.
 */
import { particles, rand, pickColor, type ParticleSpawn } from '../engine/particles';
import type { ClassId } from './classes';

interface Vec2 { x: number; y: number; }

/**
 * Generate particles along a curved slash arc.
 *
 *  baseAngle   = direction of the cut in radians (0 = horizontal right)
 *  length      = total slash length in px
 *  arcHeight   = how much the curve bulges perpendicular to the cut
 *  density     = particles per arc-step (3+ for thick slash)
 *  steps       = number of points along the arc
 */
function arcStamp(
  center: Vec2,
  baseAngle: number,
  length: number,
  arcHeight: number,
  density: number,
  steps: number,
  colors: string[],
  sizeMin: number,
  sizeMax: number,
  lifetimeMin: number,
  lifetimeMax: number,
  jitter: number,
): ParticleSpawn[] {
  const out: ParticleSpawn[] = [];
  const ca = Math.cos(baseAngle);
  const sa = Math.sin(baseAngle);
  const px = -sa; // perpendicular for arc bulge
  const py = ca;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps - 0.5; // -0.5 .. 0.5
    const along = u * length;
    // Parabolic bulge: max at center (u=0), zero at ends
    const bulge = (1 - 4 * u * u) * arcHeight;
    const x = center.x + ca * along + px * bulge;
    const y = center.y + sa * along + py * bulge;
    for (let k = 0; k < density; k++) {
      out.push({
        x: x + rand(-jitter, jitter),
        y: y + rand(-jitter, jitter),
        size: rand(sizeMin, sizeMax),
        color: pickColor(colors),
        lifetime: rand(lifetimeMin, lifetimeMax),
      });
    }
  }
  return out;
}

// === Knight: heavy curved diagonal slash ==================================

const KNIGHT_SLASH = ['#fff', '#e8e8e8', '#c0c0c0', '#fff', '#fff8e0'];
const KNIGHT_GLINT = ['#fff', '#ffd76b', '#fff8b0'];

export function fireKnightSlashVfx(target: Vec2): void {
  // Massive curved arc — diagonal upper-right → lower-left, deep bulge
  const baseAngle = (135 * Math.PI) / 180;
  const length = 450;
  const arcHeight = 100;
  const burst: ParticleSpawn[] = [];
  burst.push(...arcStamp(target, baseAngle, length, arcHeight, 6, 110, KNIGHT_SLASH, 5, 9, 360, 600, 5));

  // Sparks flying off the arc — cluster mostly along the curve, perpendicular
  const ca = Math.cos(baseAngle), sa = Math.sin(baseAngle);
  const perpX = -sa, perpY = ca;
  for (let i = 0; i <= 24; i++) {
    const u = i / 24 - 0.5;
    const along = u * length;
    const bulge = (1 - 4 * u * u) * arcHeight;
    const x = target.x + ca * along + perpX * bulge;
    const y = target.y + sa * along + perpY * bulge;
    for (let k = 0; k < 4; k++) {
      const sign = Math.random() < 0.5 ? 1 : -1;
      burst.push({
        x, y,
        vx: perpX * sign * rand(0.1, 0.32) + rand(-0.06, 0.06),
        vy: perpY * sign * rand(0.1, 0.32) + rand(-0.06, 0.06),
        ay: 0.001,
        size: rand(3, 6),
        color: pickColor(KNIGHT_GLINT),
        lifetime: rand(450, 800),
        drag: 0.0015,
      });
    }
  }
  // Impact splash at target
  for (let i = 0; i < 40; i++) {
    const a = rand(0, Math.PI * 2);
    const speed = rand(0.12, 0.36);
    burst.push({
      x: target.x + rand(-4, 4),
      y: target.y + rand(-4, 4),
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      size: rand(4, 7),
      color: pickColor(KNIGHT_GLINT),
      lifetime: rand(450, 800),
      drag: 0.003,
    });
  }
  particles.emit(burst);
}

// === Rogue: 3 rapid curved cuts ==========================================

const ROGUE_FLICKER = ['#fff', '#ffd76b', '#c8443a', '#ff7a3a', '#fff'];

export function fireRogueDaggerVfx(target: Vec2): void {
  const fire = (offsetMs: number, angleDeg: number, sign: 1 | -1) => {
    setTimeout(() => {
      // Each cut is a curved arc — short, fast slash
      const baseAngle = (angleDeg * Math.PI) / 180;
      const burst: ParticleSpawn[] = [];
      burst.push(...arcStamp(
        { x: target.x + rand(-6, 6), y: target.y + rand(-6, 6) },
        baseAngle, 200, 50 * sign, 4, 60, ROGUE_FLICKER, 4, 6, 240, 420, 4,
      ));
      // Quick scatter sparks
      for (let i = 0; i < 28; i++) {
        const a = rand(0, Math.PI * 2);
        const speed = rand(0.12, 0.34);
        burst.push({
          x: target.x,
          y: target.y,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          size: rand(3, 5),
          color: pickColor(ROGUE_FLICKER),
          lifetime: rand(280, 520),
          drag: 0.003,
        });
      }
      particles.emit(burst);
    }, offsetMs);
  };
  // 3 cuts in rapid succession at different angles, alternating curve direction
  fire(0,   25,   1);
  fire(120, -55, -1);
  fire(240, 110,  1);
}

// === Cleric: golden sweeping arc with rays ===============================

const CLERIC_SWING = ['#ffd76b', '#fff0b8', '#fff', '#fff8a8'];

export function fireClericSwingVfx(target: Vec2): void {
  // Wide curved horizontal arc + sun rays
  const burst: ParticleSpawn[] = [];
  burst.push(...arcStamp(target, 0, 320, -65, 5, 80, CLERIC_SWING, 5, 7, 340, 560, 5));
  // 8 sun-ray beams fanning out
  for (let r = 0; r < 8; r++) {
    const angle = (r / 8) * Math.PI * 2;
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);
    const rayLen = 110;
    const raySteps = 22;
    for (let s = 1; s <= raySteps; s++) {
      const u = s / raySteps;
      burst.push({
        x: target.x + ca * rayLen * u + rand(-2, 2),
        y: target.y + sa * rayLen * u + rand(-2, 2),
        size: rand(3, 5),
        color: pickColor(CLERIC_SWING),
        lifetime: rand(280, 520),
        fadeOut: 240,
      });
    }
  }
  particles.emit(burst);
}

// === Mage: arcane vortex ==================================================

const MAGE_WISP = ['#9b6dd1', '#c97df0', '#e0a8ff', '#fff'];

export function fireMageMeleeVfx(target: Vec2): void {
  const burst: ParticleSpawn[] = [];
  for (let i = 0; i < 90; i++) {
    const a = rand(0, Math.PI * 2);
    const r = rand(0, 50);
    burst.push({
      x: target.x + Math.cos(a) * r,
      y: target.y + Math.sin(a) * r,
      vx: rand(-0.08, 0.08),
      vy: rand(-0.18, -0.04),
      size: rand(3, 5),
      color: pickColor(MAGE_WISP),
      lifetime: rand(550, 1000),
    });
  }
  for (let i = 0; i < 40; i++) {
    const a = rand(0, Math.PI * 2);
    const speed = rand(0.06, 0.22);
    burst.push({
      x: target.x,
      y: target.y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      size: rand(4, 6),
      color: pickColor(['#fff', '#e0a8ff']),
      lifetime: rand(400, 700),
      drag: 0.003,
    });
  }
  particles.emit(burst);
}

// === Dispatch by class ====================================================

export function fireMeleeVfxForClass(classId: ClassId, target: Vec2): void {
  switch (classId) {
    case 'knight':  fireKnightSlashVfx(target); break;
    case 'rogue':   fireRogueDaggerVfx(target); break;
    case 'cleric':  fireClericSwingVfx(target); break;
    case 'mage':    fireMageMeleeVfx(target); break;
  }
}
