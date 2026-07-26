/**
 * Background music bus + one-shot SFX.
 * Music: one looping track at a time; crossfades on switch.
 * Audio unlocks on the first user gesture (browser autoplay policy).
 */
export type MusicId = 'menu' | 'dungeon' | 'combat';

export type SfxId =
  | 'ui_menu_select'
  | 'ui_click'
  | 'ui_open'
  | 'door_open'
  | 'door_locked'
  | 'chest_open'
  | 'step_stone'
  | 'melee_swing'
  | 'melee_miss'
  | 'melee_hit'
  | 'melee_crit'
  | 'enemy_hit_m'
  | 'enemy_hit_f'
  | 'spell_heal'
  | 'stinger_victory'
  | 'stinger_wipe';

const TRACKS: Record<MusicId, string> = {
  menu: '/audio/music/mus_menu.wav',
  dungeon: '/audio/music/mus_dungeon_explore.wav',
  combat: '/audio/music/mus_combat_loop.wav',
};

const SFX: Record<SfxId, string | readonly string[]> = {
  ui_menu_select: '/audio/sfx/sfx_ui_menu_select.wav',
  ui_click: '/audio/sfx/sfx_ui_click.wav',
  ui_open: '/audio/sfx/sfx_ui_open.wav',
  door_open: '/audio/sfx/sfx_door_open.wav',
  door_locked: '/audio/sfx/sfx_door_locked.wav',
  chest_open: '/audio/sfx/sfx_chest_open.wav',
  step_stone: [
    '/audio/sfx/sfx_step_stone_01.wav',
    '/audio/sfx/sfx_step_stone_02.wav',
    '/audio/sfx/sfx_step_stone_03.wav',
  ],
  melee_swing: '/audio/sfx/sfx_melee_swing.wav',
  melee_miss: '/audio/sfx/sfx_melee_miss.wav',
  melee_hit: [
    '/audio/sfx/sfx_melee_hit_01.wav',
    '/audio/sfx/sfx_melee_hit_02.wav',
    '/audio/sfx/sfx_melee_hit_03.wav',
    '/audio/sfx/sfx_melee_hit_04.wav',
    '/audio/sfx/sfx_melee_hit_05.wav',
    '/audio/sfx/sfx_melee_hit_06.wav',
    '/audio/sfx/sfx_melee_hit_07.wav',
    '/audio/sfx/sfx_melee_hit_08.wav',
  ],
  melee_crit: '/audio/sfx/sfx_melee_crit.wav',
  enemy_hit_m: [
    '/audio/sfx/sfx_enemy_hit_m_01.wav',
    '/audio/sfx/sfx_enemy_hit_m_02.wav',
  ],
  enemy_hit_f: [
    '/audio/sfx/sfx_enemy_hit_f_01.wav',
    '/audio/sfx/sfx_enemy_hit_f_02.wav',
    '/audio/sfx/sfx_enemy_hit_f_03.wav',
    '/audio/sfx/sfx_enemy_hit_f_04.wav',
  ],
  spell_heal: '/audio/sfx/sfx_spell_heal.wav',
  stinger_victory: '/audio/music/mus_stinger_victory.wav',
  stinger_wipe: '/audio/music/mus_stinger_wipe.wav',
};

const FADE_MS = 700;
const DEFAULT_VOLUME = 0.42;
const SFX_VOLUME = 0.55;
const UI_VOLUME = 0.4;
const STEP_VOLUME = 0.32;
const STINGER_VOLUME = 0.62;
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
}

async function playId(id: MusicId) {
  const el = getEl(id);
  el.volume = 0;
  try {
    await el.play();
  } catch {
    // Autoplay blocked — unlock listeners will retry on first gesture.
    unlocked = false;
    ensureUnlockListeners();
    return;
  }
  unlocked = true;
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
    // Always attempt play (works during boot when the browser allows autoplay;
    // otherwise the unlock gesture retries).
    if (current === desired && currentEl && !currentEl.paused) {
      currentEl.volume = volume;
      return;
    }
    if (current !== desired) {
      await stopCurrent();
    }
    if (desired !== null && enabled) {
      await playId(desired);
    }
  } finally {
    fading = false;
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
  if (desired === id) {
    // Re-try if we wanted this track but autoplay failed earlier.
    if (id !== null && enabled && (!currentEl || currentEl.paused || current !== id)) {
      void applyDesired();
    }
    return;
  }
  desired = id;
  void applyDesired();
}

/** Preload + try to start menu music as early as the loading screen. */
export function startBootMusic() {
  ensureUnlockListeners();
  const el = getEl('menu');
  try {
    el.load();
  } catch {
    /* ignore */
  }
  setMusic('menu');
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

function pickSfxPath(id: SfxId): string {
  const entry = SFX[id];
  if (typeof entry === 'string') return entry;
  return entry[Math.floor(Math.random() * entry.length)]!;
}

function sfxVolumeFor(id: SfxId): number {
  if (id === 'stinger_victory' || id === 'stinger_wipe') return STINGER_VOLUME;
  if (id === 'ui_click' || id === 'ui_open' || id === 'ui_menu_select') return UI_VOLUME;
  if (id === 'step_stone') return STEP_VOLUME;
  return SFX_VOLUME;
}

/** Fire a one-shot SFX (overlaps allowed). Safe if autoplay is still locked. */
export function playSfx(id: SfxId) {
  ensureUnlockListeners();
  const path = pickSfxPath(id);
  const el = new Audio(path);
  el.volume = sfxVolumeFor(id);
  void el.play().catch(() => {
    /* autoplay / missing file — ignore */
  });
}

/** Hurt vocalization pool split by hero gender. */
export function playHeroHurtSfx(gender: 'm' | 'f') {
  playSfx(gender === 'f' ? 'enemy_hit_f' : 'enemy_hit_m');
}
