/**
 * Melee attack VFX. Class-specific slashes — big, bright, readable arcs.
 * Knight: one massive diagonal sweep. Rogue: a crossing X of fast cuts.
 * Cleric: wide golden swing. Mage: arcane swirl. Caster melees also emit a
 * small light flash (handled in state.ts), like a faint echo of their spells.
 */
import { particles, rand, pickColor, type ParticleSpawn } from '../engine/particles';
import type { ClassId } from './classes';

interface Vec2 { x: number; y: number; }

/**
 * Particles along a curved slash arc. Size tapers fat-in-the-middle so the
 * cut reads as a swoosh, not a uniform smear.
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
  const px = -sa;
  const py = ca;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps - 0.5; // -0.5 .. 0.5
    const along = u * length;
    const fat = 1 - 4 * u * u; // 1 at center, 0 at ends
    const bulge = fat * arcHeight;
    const x = center.x + ca * along + px * bulge;
    const y = center.y + sa * along + py * bulge;
    const sMax = sizeMax * (0.45 + 0.55 * fat); // thicker mid-slash
    for (let k = 0; k < density; k++) {
      out.push({
        x: x + rand(-jitter, jitter),
        y: y + rand(-jitter, jitter),
        size: rand(sizeMin, sMax),
        color: pickColor(colors),
        lifetime: rand(lifetimeMin, lifetimeMax),
        fadeOut: 160,
      });
    }
  }
  return out;
}

/** A single readable slash: a coloured body arc + a bright white spine on top. */
function slash(
  center: Vec2,
  angleDeg: number,
  length: number,
  arcHeight: number,
  colors: string[],
): ParticleSpawn[] {
  const a = (angleDeg * Math.PI) / 180;
  const out: ParticleSpawn[] = [];
  // Body — wide, coloured.
  out.push(...arcStamp(center, a, length, arcHeight, 7, 130, colors, 5, 13, 320, 560, 5));
  // Spine — thin, pure white, sits on top for a crisp leading edge.
  out.push(...arcStamp(center, a, length * 0.96, arcHeight * 0.96, 3, 130, ['#fff', '#fff8e0'], 2, 5, 240, 420, 2));
  return out;
}

// === Knight: one massive diagonal sweep =================================

const KNIGHT_SLASH = ['#fff', '#e8e8e8', '#c0c0c0', '#fff8e0'];
const KNIGHT_GLINT = ['#fff', '#ffd76b', '#fff8b0'];

export function fireKnightSlashVfx(target: Vec2): void {
  const baseAngle = (135 * Math.PI) / 180;
  const length = 560;
  const arcHeight = 130;
  const burst: ParticleSpawn[] = [];
  burst.push(...slash(target, 135, length, arcHeight, KNIGHT_SLASH));

  // Glints flying off the curve, perpendicular.
  const ca = Math.cos(baseAngle), sa = Math.sin(baseAngle);
  const perpX = -sa, perpY = ca;
  for (let i = 0; i <= 28; i++) {
    const u = i / 28 - 0.5;
    const along = u * length;
    const bulge = (1 - 4 * u * u) * arcHeight;
    const x = target.x + ca * along + perpX * bulge;
    const y = target.y + sa * along + perpY * bulge;
    for (let k = 0; k < 4; k++) {
      const sign = Math.random() < 0.5 ? 1 : -1;
      burst.push({
        x, y,
        vx: perpX * sign * rand(0.12, 0.4) + rand(-0.06, 0.06),
        vy: perpY * sign * rand(0.12, 0.4) + rand(-0.06, 0.06),
        ay: 0.001,
        size: rand(3, 7),
        color: pickColor(KNIGHT_GLINT),
        lifetime: rand(450, 850),
        drag: 0.0015,
      });
    }
  }
  // Impact splash at target.
  for (let i = 0; i < 60; i++) {
    const a = rand(0, Math.PI * 2);
    const speed = rand(0.14, 0.5);
    burst.push({
      x: target.x + rand(-5, 5),
      y: target.y + rand(-5, 5),
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      size: rand(4, 9),
      color: pickColor(KNIGHT_GLINT),
      lifetime: rand(450, 820),
      drag: 0.003,
    });
  }
  particles.emit(burst);
}

// === Rogue: a crossing X of fast cuts ===================================

const ROGUE_STEEL = ['#fff', '#cfe6ff', '#9fd0ff', '#fff'];
const ROGUE_BLOOD = ['#ff7a3a', '#c8443a', '#ffd76b', '#fff'];

export function fireRogueDaggerVfx(target: Vec2): void {
  const cut = (offsetMs: number, angleDeg: number, sign: 1 | -1, colors: string[]) => {
    setTimeout(() => {
      const burst: ParticleSpawn[] = [];
      burst.push(...slash(
        { x: target.x + rand(-5, 5), y: target.y + rand(-5, 5) },
        angleDeg, 300, 38 * sign, colors,
      ));
      for (let i = 0; i < 26; i++) {
        const a = rand(0, Math.PI * 2);
        const speed = rand(0.16, 0.42);
        burst.push({
          x: target.x, y: target.y,
          vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
          size: rand(3, 6),
          color: pickColor(colors),
          lifetime: rand(260, 480),
          drag: 0.003,
        });
      }
      particles.emit(burst);
    }, offsetMs);
  };
  // Crisp crossing X (↘ then ↗), then a fast horizontal flourish.
  cut(0, 45, 1, ROGUE_STEEL);
  cut(110, -45, -1, ROGUE_STEEL);
  cut(220, 10, 1, ROGUE_BLOOD);
}

// === Cleric: wide golden swing ==========================================

const CLERIC_SWING = ['#ffd76b', '#fff0b8', '#fff', '#fff8a8'];

export function fireClericSwingVfx(target: Vec2): void {
  const burst: ParticleSpawn[] = [];
  burst.push(...slash(target, 0, 420, -85, CLERIC_SWING));
  // Sun-ray beams fanning out.
  for (let r = 0; r < 10; r++) {
    const angle = (r / 10) * Math.PI * 2;
    const ca = Math.cos(angle), sa = Math.sin(angle);
    const rayLen = 130;
    for (let s = 1; s <= 22; s++) {
      const u = s / 22;
      burst.push({
        x: target.x + ca * rayLen * u + rand(-2, 2),
        y: target.y + sa * rayLen * u + rand(-2, 2),
        size: rand(3, 6),
        color: pickColor(CLERIC_SWING),
        lifetime: rand(280, 540),
        fadeOut: 240,
      });
    }
  }
  particles.emit(burst);
}

// === Mage: arcane swirl =================================================

const MAGE_WISP = ['#9b6dd1', '#c97df0', '#e0a8ff', '#fff'];

export function fireMageMeleeVfx(target: Vec2): void {
  const burst: ParticleSpawn[] = [];
  // Rising swirl — dense and chunky.
  for (let i = 0; i < 220; i++) {
    const a = rand(0, Math.PI * 2);
    const r = rand(0, 72);
    burst.push({
      x: target.x + Math.cos(a) * r,
      y: target.y + Math.sin(a) * r,
      vx: Math.cos(a + Math.PI / 2) * rand(0.06, 0.22),
      vy: rand(-0.26, -0.05),
      size: rand(5, 12),
      color: pickColor(MAGE_WISP),
      lifetime: rand(600, 1100),
      drag: 0.001,
    });
  }
  // Bright core burst.
  for (let i = 0; i < 90; i++) {
    const a = rand(0, Math.PI * 2);
    const speed = rand(0.1, 0.34);
    burst.push({
      x: target.x, y: target.y,
      vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
      size: rand(6, 13),
      color: pickColor(['#fff', '#e0a8ff']),
      lifetime: rand(440, 800),
      drag: 0.0025,
    });
  }
  particles.emit(burst);
}

/** Small light flash for caster melee (smaller than a spell). null = none. */
export function meleeFlashColor(classId: ClassId): { r: number; g: number; b: number; radius: number } | null {
  if (classId === 'mage') return { r: 180, g: 110, b: 255, radius: 2.6 };
  if (classId === 'cleric') return { r: 255, g: 220, b: 130, radius: 2.6 };
  return null;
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
