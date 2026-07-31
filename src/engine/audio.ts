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
  | 'melee_hit'
  | 'enemy_hit_m'
  | 'enemy_hit_f'
  | 'spell_heal'
  | 'stinger_victory'
  | 'stinger_wipe';

const TRACKS: Record<MusicId, string> = {
  menu: '/audio/music/mus_menu.ogg',
  dungeon: '/audio/music/mus_dungeon_explore.ogg',
  combat: '/audio/music/mus_combat_loop.ogg',
};

const SFX: Record<SfxId, string | readonly string[]> = {
  ui_menu_select: '/audio/sfx/sfx_ui_menu_select.ogg',
  ui_click: '/audio/sfx/sfx_ui_click.ogg',
  ui_open: '/audio/sfx/sfx_ui_open.ogg',
  door_open: '/audio/sfx/sfx_door_open.ogg',
  door_locked: '/audio/sfx/sfx_door_locked.ogg',
  chest_open: '/audio/sfx/sfx_chest_open.ogg',
  step_stone: '/audio/sfx/sfx_step_stone_01.ogg',
  melee_swing: '/audio/sfx/sfx_melee_swing.ogg',
  /** Universal melee impact (was sfx_melee_crit) — hits on enemies and on heroes. */
  melee_hit: '/audio/sfx/sfx_melee_crit.ogg',
  enemy_hit_m: [
    '/audio/sfx/sfx_enemy_hit_m_01.ogg',
    '/audio/sfx/sfx_enemy_hit_m_02.ogg',
  ],
  enemy_hit_f: [
    '/audio/sfx/sfx_enemy_hit_f_01.ogg',
    '/audio/sfx/sfx_enemy_hit_f_02.ogg',
    '/audio/sfx/sfx_enemy_hit_f_03.ogg',
    '/audio/sfx/sfx_enemy_hit_f_04.ogg',
  ],
  spell_heal: '/audio/sfx/sfx_spell_heal.ogg',
  stinger_victory: '/audio/music/mus_stinger_victory.ogg',
  stinger_wipe: '/audio/music/mus_stinger_wipe.ogg',
};

const FADE_MS = 700;
const DEFAULT_VOLUME = 0.42;
const SFX_VOLUME = 0.55;
const UI_VOLUME = 0.4;
const STEP_VOLUME = 0.32;
const STINGER_VOLUME = 0.62;
/** Dungeon bed fades in this many ms before the victory stinger ends. */
const VICTORY_STINGER_LEAD_MS = 1000;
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

async function playId(id: MusicId): Promise<boolean> {
  const el = getEl(id);
  el.volume = 0;
  try {
    await el.play();
  } catch {
    // Autoplay blocked — unlock listeners will retry on first gesture.
    // Must NOT spin applyDesired here or the main thread starves (loading stuck at 0%).
    unlocked = false;
    ensureUnlockListeners();
    return false;
  }
  unlocked = true;
  currentEl = el;
  current = id;
  await fadeTo(el, enabled ? volume : 0, FADE_MS);
  return true;
}

async function applyDesired() {
  if (fading) return;
  fading = true;
  let played = false;
  try {
    if (!enabled || desired === null) {
      await stopCurrent();
      return;
    }
    // Always attempt play (works during boot when the browser allows autoplay;
    // otherwise the unlock gesture retries).
    if (current === desired && currentEl && !currentEl.paused) {
      currentEl.volume = volume;
      played = true;
      return;
    }
    if (current !== desired) {
      await stopCurrent();
    }
    if (desired !== null && enabled) {
      played = await playId(desired);
    }
  } finally {
    fading = false;
    // Retry only after a successful unlock/play path — never on autoplay denial.
    if (played && desired !== current && enabled) {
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
    case 'map-editor':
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

/** Resume looping music near the end of a stinger (timing from file metadata). */
export function scheduleMusicAfterStinger(
  stingerId: 'stinger_victory' | 'stinger_wipe',
  musicId: MusicId,
  leadMs = VICTORY_STINGER_LEAD_MS,
): () => void {
  const path = pickSfxPath(stingerId);
  const probe = new Audio(path);
  let timer: number | undefined;
  let cancelled = false;

  const schedule = (durationSec: number) => {
    if (cancelled) return;
    const delay = Math.max(0, durationSec * 1000 - leadMs);
    timer = window.setTimeout(() => {
      if (!cancelled) setMusic(musicId);
    }, delay);
  };

  probe.addEventListener(
    'loadedmetadata',
    () => {
      const d = probe.duration;
      schedule(Number.isFinite(d) && d > 0 ? d : 5);
    },
    { once: true },
  );
  probe.addEventListener(
    'error',
    () => {
      if (!cancelled) schedule(5);
    },
    { once: true },
  );
  probe.load();

  return () => {
    cancelled = true;
    if (timer !== undefined) window.clearTimeout(timer);
  };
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

/** Hero takes damage: impact + gender vocalization (combat, traps, hazards). */
export function playHeroHurtSfx(gender: 'm' | 'f') {
  playSfx('melee_hit');
  playSfx(gender === 'f' ? 'enemy_hit_f' : 'enemy_hit_m');
}
