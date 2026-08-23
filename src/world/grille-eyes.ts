/**
 * Rare “eyes in the grille” wall-decal variant — per-tile schedule, no map edits.
 * Only `grille` decals briefly alpha-blend `grilleEyes` on top; long idle gaps between peeks.
 */

type Phase = 'idle' | 'active';

interface TileSched {
  phase: Phase;
  until: number;
  started: number;
}

const sched = new Map<string, TileSched>();

/** Gap between eye peeks (ms) — rare enough to startle, not spammy. */
const IDLE_MS: [number, number] = [37500, 90000];
/** How long the red eyes stay visible (ms). */
const ACTIVE_MS: [number, number] = [1800, 4200];
/** Fade in/out at peek start/end (ms). */
const FADE_MS = 180;

function smoothstep(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

function randBetween(lo: number, hi: number): number {
  return lo + Math.random() * (hi - lo);
}

function tileKey(mapId: string, tileIdx: number): string {
  return `${mapId}:${tileIdx}`;
}

/** Stagger first peek so a row of grilles does not all blink together. */
function initialIdle(mapId: string, tileIdx: number): number {
  let h = 0;
  const s = `${mapId}#${tileIdx}`;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  const t = Math.abs(h % 1000) / 1000;
  const [lo, hi] = IDLE_MS;
  return lo + t * (hi - lo);
}

function ensure(mapId: string, tileIdx: number, now: number): TileSched {
  const k = tileKey(mapId, tileIdx);
  let s = sched.get(k);
  if (!s) {
    s = { phase: 'idle', until: now + initialIdle(mapId, tileIdx), started: now };
    sched.set(k, s);
  }
  return s;
}

function tick(mapId: string, tileIdx: number, now: number): TileSched {
  const s = ensure(mapId, tileIdx, now);
  if (s.phase === 'idle' && now >= s.until) {
    s.phase = 'active';
    s.started = now;
    s.until = now + randBetween(ACTIVE_MS[0], ACTIVE_MS[1]);
  } else if (s.phase === 'active' && now >= s.until) {
    s.phase = 'idle';
    s.started = now;
    s.until = now + randBetween(IDLE_MS[0], IDLE_MS[1]);
  }
  return s;
}

/** Eye overlay alpha for a grille tile (0 = hidden, 1 = full peek). */
export function getGrilleEyeBlend(mapId: string, tileIdx: number, now: number): number {
  const s = tick(mapId, tileIdx, now);
  if (s.phase !== 'active') return 0;
  const elapsed = now - s.started;
  const remaining = s.until - now;
  let t = 1;
  if (elapsed < FADE_MS) t = elapsed / FADE_MS;
  else if (remaining < FADE_MS) t = remaining / FADE_MS;
  return smoothstep(t);
}

/** Drop schedules when leaving a map / starting fresh. */
export function clearGrilleEyeSchedules(mapId?: string): void {
  if (!mapId) {
    sched.clear();
    return;
  }
  const prefix = `${mapId}:`;
  for (const k of [...sched.keys()]) {
    if (k.startsWith(prefix)) sched.delete(k);
  }
}
