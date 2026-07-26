/**
 * Background music bus. One looping track at a time; crossfades on switch.
 * Audio unlocks on the first user gesture (browser autoplay policy).
 */
export type MusicId = 'menu' | 'dungeon' | 'combat';

const TRACKS: Record<MusicId, string> = {
  menu: '/audio/music/mus_menu.wav',
  dungeon: '/audio/music/mus_dungeon_explore.wav',
  combat: '/audio/music/mus_combat_loop.wav',
};

const FADE_MS = 700;
const DEFAULT_VOLUME = 0.42;
const TICK_MS = 50;

let unlocked = false;
let enabled = true;
let volume = DEFAULT_VOLUME;
let desired: MusicId | null = null;
let current: MusicId | null = null;
let currentEl: HTMLAudioElement | null = null;
let fading = false;
let unlockBound = false;

const cache = new Map<MusicId, HTMLAudioElement>();

function ensureUnlockListeners() {
  if (unlockBound || typeof window === 'undefined') return;
  unlockBound = true;
  const unlock = () => {
    if (unlocked) return;
    unlocked = true;
    // Nudge the AudioContext path: resume/play whatever we want now.
    void applyDesired();
  };
  window.addEventListener('pointerdown', unlock, { once: true });
  window.addEventListener('keydown', unlock, { once: true });
}

function getEl(id: MusicId): HTMLAudioElement {
  let el = cache.get(id);
  if (el) return el;
  el = new Audio(TRACKS[id]);
  el.loop = true;
  el.preload = 'auto';
  el.volume = 0;
  cache.set(id, el);
  return el;
}

function fadeTo(
  el: HTMLAudioElement,
  targetVol: number,
  ms: number,
): Promise<void> {
  return new Promise((resolve) => {
    const start = el.volume;
    const t0 = performance.now();
    const step = () => {
      const t = Math.min(1, (performance.now() - t0) / ms);
      el.volume = start + (targetVol - start) * t;
      if (t < 1) {
        window.setTimeout(step, TICK_MS);
      } else {
        el.volume = targetVol;
        resolve();
      }
    };
    step();
  });
}

async function stopCurrent(ms = FADE_MS) {
  const el = currentEl;
  currentEl = null;
  current = null;
  if (!el) return;
  await fadeTo(el, 0, ms);
  el.pause();
  // Do not rewind — dungeon (and others) resume mid-loop after combat.
}

async function playId(id: MusicId) {
  const el = getEl(id);
  el.volume = 0;
  try {
    await el.play();
  } catch {
    // Autoplay blocked — wait for unlock gesture.
    unlocked = false;
    return;
  }
  currentEl = el;
  current = id;
  await fadeTo(el, enabled ? volume : 0, FADE_MS);
}

async function applyDesired() {
  if (fading) return;
  fading = true;
  try {
    if (!enabled || desired === null) {
      await stopCurrent();
      return;
    }
    if (!unlocked) return;
    if (current === desired && currentEl && !currentEl.paused) {
      currentEl.volume = volume;
      return;
    }
    if (current !== desired) {
      await stopCurrent();
    }
    if (desired !== null && enabled && unlocked) {
      await playId(desired);
    }
  } finally {
    fading = false;
    // If desired changed mid-fade, catch up.
    if (desired !== current && enabled) {
      void applyDesired();
    } else if (!enabled && currentEl) {
      void stopCurrent(200);
    }
  }
}

/** Request a looping music bed (or null to silence). */
export function setMusic(id: MusicId | null) {
  ensureUnlockListeners();
  if (desired === id) return;
  desired = id;
  void applyDesired();
}

export function setMusicEnabled(on: boolean) {
  ensureUnlockListeners();
  enabled = on;
  if (!on) {
    void stopCurrent(300);
  } else {
    void applyDesired();
  }
}

export function setMusicVolume(v: number) {
  volume = Math.max(0, Math.min(1, v));
  if (currentEl && enabled && !fading) currentEl.volume = volume;
}

export function musicTrackForScene(scene: string): MusicId | null {
  switch (scene) {
    case 'start':
    case 'creation':
      return 'menu';
    case 'dungeon':
      return 'dungeon';
    case 'combat':
      return 'combat';
    default:
      return null;
  }
}
