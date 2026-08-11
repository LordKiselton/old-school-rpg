/**
 * Presentation-only camera offsets (wall-bump / hit-kick).
 * Never touches logical position, LOS, or combat resolution — Viewport
 * folds the sample into the same canvas translate used by combat shake.
 */

export interface CameraOffset {
  x: number;
  y: number;
}

/** Screen-space bump direction when a step is blocked (pixels at peak). */
export interface BumpDir {
  x: number;
  y: number;
}

const BUMP_DURATION_MS = 170;
const KICK_DURATION_MS = 220;
const KICK_AMP_Y = 10;
const RUMBLE_DURATION_MS = 560;
const RUMBLE_AMP = 5;

interface Bump {
  t0: number;
  duration: number;
  dx: number;
  dy: number;
}

interface Kick {
  t0: number;
  duration: number;
  magnitude: number;
}

interface Rumble {
  t0: number;
  duration: number;
  magnitude: number;
  /** Prefer horizontal slide feel (−1..1). */
  biasX: number;
}

let bump: Bump | null = null;
let kick: Kick | null = null;
let rumble: Rumble | null = null;

/** Short lurch toward the blocked tile, then spring back. */
export function startWallBump(dir: BumpDir) {
  bump = {
    t0: performance.now(),
    duration: BUMP_DURATION_MS,
    dx: dir.x,
    dy: dir.y,
  };
}

/** Directional recoil when the party takes a hit (down = “into” the view). */
export function startHitKick(magnitude = 1) {
  kick = {
    t0: performance.now(),
    duration: KICK_DURATION_MS,
    magnitude: Math.max(0.2, magnitude),
  };
}

/** Light screen rumble — secret wall sliding open/closed. */
export function startSecretSlideFeel(opts?: { magnitude?: number; biasX?: number }) {
  rumble = {
    t0: performance.now(),
    duration: RUMBLE_DURATION_MS,
    magnitude: Math.max(0.2, opts?.magnitude ?? 0.55),
    biasX: opts?.biasX ?? 0,
  };
}

export function sampleCameraFeel(now: number): CameraOffset {
  let x = 0;
  let y = 0;

  if (bump) {
    const t = (now - bump.t0) / bump.duration;
    if (t >= 1) {
      bump = null;
    } else {
      // Peak mid-lurch, slight overshoot rebound on the way home.
      const envelope = Math.sin(t * Math.PI);
      const rebound = t > 0.55 ? Math.sin((t - 0.55) * Math.PI * 2) * -0.28 : 0;
      const k = envelope + rebound;
      x += bump.dx * k;
      y += bump.dy * k;
    }
  }

  if (kick) {
    const t = (now - kick.t0) / kick.duration;
    if (t >= 1) {
      kick = null;
    } else {
      const decay = (1 - t) * (1 - t);
      const pulse = Math.sin(Math.min(1, t * 1.6) * Math.PI);
      y += pulse * decay * KICK_AMP_Y * kick.magnitude;
      x += (Math.sin(t * Math.PI * 3) * 0.35) * decay * KICK_AMP_Y * kick.magnitude;
    }
  }

  if (rumble) {
    const t = (now - rumble.t0) / rumble.duration;
    if (t >= 1) {
      rumble = null;
    } else {
      const decay = (1 - t) * (1 - t);
      const mag = RUMBLE_AMP * rumble.magnitude * decay;
      // A couple of quick horizontal shakes + tiny vertical chatter.
      x += (Math.sin(t * Math.PI * 5) + rumble.biasX * Math.sin(t * Math.PI)) * mag;
      y += Math.sin(t * Math.PI * 7) * mag * 0.35;
    }
  }

  return { x, y };
}

/** Map a grid step attempt onto screen bump axes (view-relative). */
export function bumpDirForStep(
  action: 'forward' | 'back' | 'strafeL' | 'strafeR',
): BumpDir {
  switch (action) {
    case 'forward':
      return { x: 0, y: 5 };
    case 'back':
      return { x: 0, y: -4 };
    case 'strafeL':
      return { x: -5, y: 1 };
    case 'strafeR':
      return { x: 5, y: 1 };
  }
}
