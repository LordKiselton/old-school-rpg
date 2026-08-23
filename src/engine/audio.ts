/**
 * Background music bus + one-shot SFX.
 * Music: one looping track at a time; crossfades on switch.
 * Audio unlocks on the first user gesture (browser autoplay policy).
 *
 * Paths default here, then overlay `public/audio/manifest.json` (sound tool).
 */
import type { HeroSwingStyle } from '../party/character';

export type MusicId = 'menu' | 'dungeon' | 'combat' | 'campfire';

export type SfxId =
  | 'ui_menu_select'
  | 'ui_click'
  | 'ui_open'
  | 'ui_hover'
  | 'ui_typewriter'
  | 'ui_dialogue_typewriter'
  | 'shop_stage'
  | 'shop_unstage'
  | 'shop_deal'
  | 'shop_close'
  | 'shop_error'
  | 'door_open'
  | 'door_locked'
  | 'chest_open'
  | 'step_stone'
  | 'melee_swing'
  | 'melee_swing_twohand'
  | 'melee_swing_dual'
  | 'melee_swing_staff'
  | 'melee_hit'
  | 'enemy_hit_m'
  | 'enemy_hit_f'
  | 'spell_heal'
  | 'stinger_victory'
  | 'stinger_wipe'
  | 'quest_start'
  | 'quest_complete'
  | 'item_equip'
  | 'item_unequip'
  | 'scroll_learn'
  | 'level_up'
  | 'campfire_rest'
  | 'loot_gain'
  | 'lever_open'
  | 'lever_close'
  | 'hero_ko'
  | 'item_potion_drink';

type AudioEntry = string | readonly string[];

const TRACK_DEFAULTS: Record<MusicId, string> = {
  menu: '/audio/music/mus_menu.ogg',
  dungeon: '/audio/music/mus_dungeon_explore.ogg',
  combat: '/audio/music/mus_combat_loop.ogg',
  campfire: '/audio/music/mus_campfire.ogg',
};

const SFX_DEFAULTS: Record<SfxId, AudioEntry> = {
  ui_menu_select: '/audio/sfx/sfx_ui_menu_select.ogg',
  ui_click: '/audio/sfx/sfx_ui_click.ogg',
  ui_open: '/audio/sfx/sfx_ui_open.ogg',
  ui_hover: '',
  ui_typewriter: '',
  /** NPC dialogue typewriter — separate from cutscene so it can be rebound. */
  ui_dialogue_typewriter: '',
  shop_stage: '',
  shop_unstage: '',
  shop_deal: '',
  shop_close: '',
  shop_error: '',
  door_open: '/audio/sfx/sfx_door_open.ogg',
  door_locked: '/audio/sfx/sfx_door_locked.ogg',
  chest_open: '/audio/sfx/sfx_chest_open.ogg',
  step_stone: [
    '/audio/sfx/sfx_step_stone_01.ogg',
    '/audio/sfx/sfx_step_stone_02.ogg',
    '/audio/sfx/sfx_step_stone_03.ogg',
  ],
  melee_swing: '/audio/sfx/sfx_melee_swing.ogg',
  melee_swing_twohand: '',
  melee_swing_dual: '',
  melee_swing_staff: '',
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
  /** HP potion heal chime (spell SFX are dynamic `spell_{spellId}`). */
  spell_heal: '/audio/sfx/sfx_spell_heal.ogg',
  stinger_victory: '/audio/music/mus_stinger_victory.ogg',
  stinger_wipe: '/audio/music/mus_stinger_wipe.ogg',
  // Bound via sound tool / manifest — silent until integrated.
  quest_start: '',
  quest_complete: '',
  item_equip: '',
  item_unequip: '',
  scroll_learn: '',
  level_up: '/audio/sfx/sfx_level_up.ogg',
  campfire_rest: '',
  loot_gain: '',
  lever_open: '',
  lever_close: '',
  hero_ko: '/audio/sfx/sfx_hero_ko.ogg',
  item_potion_drink: [
    '/audio/sfx/sfx_item_potion_drink.ogg',
    '/audio/sfx/sfx_item_potion_drink_01.ogg',
  ],
};

/** Live tables — mutated by `reloadAudioManifest()`. */
let tracks: Record<MusicId, string> = { ...TRACK_DEFAULTS };
let sfxTable: Record<string, AudioEntry> = { ...SFX_DEFAULTS };
/** Per-slot gain 0..SLOT_VOLUME_MAX (SFX = playback gain; music = × master). */
let volumeTable: Record<string, number> = {};

const FADE_MS = 700;
const DEFAULT_VOLUME = 0.42;
const SFX_VOLUME = 0.55;
const UI_VOLUME = 0.4;
const STEP_VOLUME = 0.32;
const STINGER_VOLUME = 0.62;
/** Soft boost ceiling for quiet assets (Web Audio Gain when > 1). */
export const SLOT_VOLUME_MAX = 2;
/** Dungeon bed fades in this many ms before the victory stinger ends. @deprecated use audio-flow */
const VICTORY_STINGER_LEAD_MS = 1000;
const SFX_FADE_TICK_MS = 50;
const TICK_MS = 50;

export type SfxFlowTag = 'stinger' | 'celebration' | 'rest';

const trackedByTag = new Map<SfxFlowTag, Set<HTMLAudioElement>>();

/** Active dungeon presence one-shots (monster whispers) — faded out on combat entry. */
type ExplorationVoice = { el: HTMLAudioElement; gainNode: GainNode | null };
const explorationVoices = new Set<ExplorationVoice>();

/** Fade whispers out when a fight starts so they don't stack on combat SFX. */
export const PRESENCE_COMBAT_FADE_MS = 450;

let musicFlowBlocked = false;
let pendingMusicId: MusicId | null = null;
let pendingMusicCancel: (() => void) | null = null;
let musicSceneGuard: (() => string) | null = null;

/** MusicDirector sets this so flow handoffs skip dungeon when scene moved on. */
export function setMusicSceneGuard(fn: () => string) {
  musicSceneGuard = fn;
}

function sceneAllowsMusic(id: MusicId): boolean {
  if (id !== 'dungeon') return true;
  return !musicSceneGuard || musicSceneGuard() === 'dungeon';
}

/** Drop a deferred dungeon resume (combat started, menu, etc.). */
export function clearPendingFlowMusic() {
  pendingMusicId = null;
}

let unlocked = false;
let enabled = true;
let volume = DEFAULT_VOLUME;
let desired: MusicId | null = null;
let current: MusicId | null = null;
let currentEl: HTMLAudioElement | null = null;
let fading = false;
let unlockBound = false;
let manifestLoaded = false;

const cache = new Map<MusicId, HTMLAudioElement>();
/** Preloaded one-shot pool per URL — reuse voices instead of cold `new Audio`. */
const sfxWarm = new Map<string, HTMLAudioElement[]>();
/** Overlap budget (steps, rapid hits). */
const SFX_POOL = 3;
/** `HTMLMediaElement.HAVE_CURRENT_DATA` — skip play until buffered (avoids deferred bursts). */
const SFX_HAVE_DATA = 2;
/** Content hash per library path — busts browser cache after sound-tool replace. */
let pathBust = new Map<string, string>();

type ManifestFile = {
  version?: number;
  sfx?: Record<string, string | string[]>;
  music?: Record<string, string>;
  volume?: Record<string, number>;
  sources?: Record<string, { inbox?: string; hash?: string }>;
};

function resolvePlayPath(path: string): string {
  const bust = pathBust.get(path);
  if (!bust) return path;
  const sep = path.includes('?') ? '&' : '?';
  return `${path}${sep}v=${encodeURIComponent(bust)}`;
}

function stampPathBust(entry: AudioEntry | undefined, hash: string | undefined) {
  if (!hash || !entry) return;
  const list = typeof entry === 'string' ? [entry] : [...entry];
  for (const p of list) {
    if (p) pathBust.set(p, hash);
  }
}

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

function clampSlotVolume(n: number): number {
  return Math.max(0, Math.min(SLOT_VOLUME_MAX, n));
}

let audioCtx: AudioContext | null = null;

function getAudioCtx(): AudioContext {
  if (!audioCtx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    audioCtx = new AC();
  }
  if (audioCtx.state === 'suspended') void audioCtx.resume();
  return audioCtx;
}

/**
 * Play an HTMLAudioElement at linearGain.
 * gain ≤ 1 → element.volume; gain > 1 → Web Audio GainNode (can clip loud files).
 * Optional stereo pan (−1..1) always routes through Web Audio.
 */
function playElementAtGain(el: HTMLAudioElement, linearGain: number, pan?: number): GainNode | null {
  const g = Math.max(0, linearGain);
  const usePan = pan != null && Number.isFinite(pan);
  if (!usePan && g <= 1) {
    el.volume = g;
    void el.play().catch(() => {});
    return null;
  }
  el.volume = 1;
  try {
    const ctx = getAudioCtx();
    const src = ctx.createMediaElementSource(el);
    const gainNode = ctx.createGain();
    gainNode.gain.value = g;
    if (usePan) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, pan!));
      src.connect(gainNode);
      gainNode.connect(panner);
      panner.connect(ctx.destination);
    } else {
      src.connect(gainNode);
      gainNode.connect(ctx.destination);
    }
    void el.play().catch(() => {});
    return gainNode;
  } catch {
    // Element already routed, or AudioContext unavailable — fall back to max HTML volume.
    el.volume = Math.min(1, g);
    void el.play().catch(() => {});
    return null;
  }
}

function ensureSfxPool(url: string): HTMLAudioElement[] {
  let pool = sfxWarm.get(url);
  if (!pool) {
    pool = [];
    sfxWarm.set(url, pool);
  }
  while (pool.length < SFX_POOL) {
    const el = new Audio(url);
    el.preload = 'auto';
    try {
      el.load();
    } catch {
      /* ignore */
    }
    pool.push(el);
  }
  return pool;
}

/** Idle pool voice with decoded data — null if still loading. */
function acquireSfxVoice(url: string): HTMLAudioElement | null {
  const pool = ensureSfxPool(url);
  for (const el of pool) {
    if (el.paused && el.readyState >= SFX_HAVE_DATA) return el;
  }
  for (const el of pool) {
    if (el.readyState >= SFX_HAVE_DATA) {
      el.pause();
      return el;
    }
  }
  return null;
}

/** Play from pool when ready; otherwise one deferred start (no burst queue). */
function schedulePoolPlay(
  url: string,
  play: (el: HTMLAudioElement) => void,
): HTMLAudioElement | null {
  ensureSfxPool(url);
  let el = acquireSfxVoice(url);
  if (!el) {
    const pool = sfxWarm.get(url)!;
    el = pool.find((e) => e.paused) ?? pool[0];
    if (!el) return null;
    if (el.readyState < SFX_HAVE_DATA) {
      const voice = el;
      const t0 = performance.now();
      voice.addEventListener(
        'canplay',
        () => {
          if (performance.now() - t0 > 800) return;
          if (!voice.paused && voice.currentTime > 0.01) return;
          play(voice);
        },
        { once: true },
      );
      return voice;
    }
  }
  play(el);
  return el;
}

function playWarmedPath(path: string, vol: number, pan?: number): boolean {
  const url = resolvePlayPath(path);
  return schedulePoolPlay(url, (el) => {
    try {
      el.currentTime = 0;
    } catch {
      /* ignore */
    }
    playElementAtGain(el, vol, pan);
  }) != null;
}

function warmPath(path: string | null | undefined) {
  if (!path || typeof window === 'undefined') return;
  ensureSfxPool(resolvePlayPath(path));
}

function warmEntry(entry: AudioEntry | undefined) {
  if (!entry) return;
  if (typeof entry === 'string') warmPath(entry);
  else for (const p of entry) warmPath(p);
}

/** Preload a catalog / manifest SFX id (call during attack windup). */
export function warmSfxId(id: string) {
  warmEntry(sfxTable[id]);
}

function warmAllSfx() {
  for (const entry of Object.values(sfxTable)) warmEntry(entry);
}

function applyManifest(data: ManifestFile) {
  tracks = { ...TRACK_DEFAULTS };
  sfxTable = { ...SFX_DEFAULTS };
  volumeTable = {};
  pathBust = new Map();
  if (data.music) {
    for (const [id, path] of Object.entries(data.music)) {
      if (id in TRACK_DEFAULTS && typeof path === 'string') {
        tracks[id as MusicId] = path;
      }
    }
  }
  if (data.sfx) {
    for (const [id, entry] of Object.entries(data.sfx)) {
      if (entry) sfxTable[id] = entry;
    }
  }
  if (data.volume) {
    for (const [id, v] of Object.entries(data.volume)) {
      if (typeof v === 'number' && Number.isFinite(v)) volumeTable[id] = clampSlotVolume(v);
    }
  }
  if (data.sources) {
    for (const [slotId, meta] of Object.entries(data.sources)) {
      const hash = meta?.hash;
      if (!hash) continue;
      if (slotId in tracks) {
        pathBust.set(tracks[slotId as MusicId], hash);
      }
      stampPathBust(sfxTable[slotId], hash);
    }
  }
  // Drop cached music elements so new paths are picked up.
  for (const [id, el] of cache) {
    const path = tracks[id];
    const playUrl = resolvePlayPath(path);
    if (el.getAttribute('data-src') !== playUrl) {
      el.pause();
      cache.delete(id);
    }
  }
  if (current && currentEl && desired === current) {
    // Force rebuild on next apply if path changed.
    const path = tracks[current];
    const playUrl = resolvePlayPath(path);
    if (currentEl.getAttribute('data-src') !== playUrl) {
      currentEl.pause();
      currentEl = null;
      current = null;
      void applyDesired();
    } else if (enabled && !fading) {
      currentEl.volume = Math.min(1, musicTargetVolume(current));
    }
  }
  // Manifest replace keeps the same URL — drop all warm templates so new bytes load.
  sfxWarm.clear();
  warmAllSfx();
}

/** Apply a manifest object (from fetch or sound-tool integrate response). */
export function applyAudioManifest(data: ManifestFile) {
  applyManifest(data);
  manifestLoaded = true;
}

/** Load / refresh bindings from public/audio/manifest.json (sound tool). */
export async function reloadAudioManifest(): Promise<boolean> {
  try {
    const res = await fetch(`/audio/manifest.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return false;
    const data = (await res.json()) as ManifestFile;
    applyAudioManifest(data);
    return true;
  } catch {
    return false;
  }
}

/** Ensure manifest is loaded once (non-blocking for first playSfx). */
export function ensureAudioManifest() {
  if (manifestLoaded || typeof window === 'undefined') return;
  void reloadAudioManifest();
}

// Boot: load authoring overrides before the first combat SFX.
if (typeof window !== 'undefined') {
  void reloadAudioManifest();
}

export function getSfxBinding(id: string): AudioEntry | undefined {
  return sfxTable[id];
}

export function getMusicBinding(id: MusicId): string {
  return tracks[id];
}

/** Category default before per-slot override (0..SLOT_VOLUME_MAX). */
export function defaultSlotVolume(id: string, kind: 'sfx' | 'music'): number {
  if (kind === 'music') return 1;
  return categorySfxVolume(id);
}

/** Effective playback volume for a slot (0..SLOT_VOLUME_MAX). Music = gain vs master. */
export function getSlotVolume(id: string, kind: 'sfx' | 'music' = 'sfx'): number {
  if (id in volumeTable) return volumeTable[id]!;
  return defaultSlotVolume(id, kind);
}

export function hasSlotVolumeOverride(id: string): boolean {
  return id in volumeTable;
}

/** Live override (sound tool). Does not persist — call API to save. */
export function setSlotVolumeLive(id: string, value: number | null) {
  if (value === null) delete volumeTable[id];
  else volumeTable[id] = clampSlotVolume(value);
  if (current && currentEl && current === id && enabled && !fading) {
    currentEl.volume = Math.min(1, musicTargetVolume(current));
  }
}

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
  const path = tracks[id];
  const playUrl = resolvePlayPath(path);
  let el = cache.get(id);
  if (el && el.getAttribute('data-src') === playUrl) return el;
  if (el) {
    el.pause();
    cache.delete(id);
  }
  el = new Audio(playUrl);
  el.loop = true;
  el.preload = 'auto';
  el.volume = 0;
  el.setAttribute('data-src', playUrl);
  cache.set(id, el);
  return el;
}

function fadeElementTo(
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
        window.setTimeout(step, SFX_FADE_TICK_MS);
      } else {
        el.volume = targetVol;
        resolve();
      }
    };
    step();
  });
}

function fadeGainTo(gainNode: GainNode, targetGain: number, ms: number): Promise<void> {
  return new Promise((resolve) => {
    const start = gainNode.gain.value;
    const t0 = performance.now();
    const step = () => {
      const t = Math.min(1, (performance.now() - t0) / ms);
      gainNode.gain.value = start + (targetGain - start) * t;
      if (t < 1) {
        window.setTimeout(step, SFX_FADE_TICK_MS);
      } else {
        gainNode.gain.value = targetGain;
        resolve();
      }
    };
    step();
  });
}

function trackExplorationVoice(el: HTMLAudioElement, gainNode: GainNode | null) {
  const voice: ExplorationVoice = { el, gainNode };
  explorationVoices.add(voice);
  const drop = () => explorationVoices.delete(voice);
  el.addEventListener('ended', drop, { once: true });
  el.addEventListener('error', drop, { once: true });
}

function playTrackedPresencePath(path: string, vol: number, pan: number): boolean {
  const url = resolvePlayPath(path);
  return schedulePoolPlay(url, (el) => {
    try {
      el.currentTime = 0;
    } catch {
      /* ignore */
    }
    const gainNode = playElementAtGain(el, vol, pan);
    trackExplorationVoice(el, gainNode);
  }) != null;
}

/** Fade active monster presence whispers to silence (combat entry). */
export function fadeOutDungeonPresenceSfx(ms = PRESENCE_COMBAT_FADE_MS): void {
  if (explorationVoices.size === 0) return;
  const voices = [...explorationVoices];
  explorationVoices.clear();
  for (const voice of voices) {
    void (async () => {
      try {
        if (voice.gainNode) {
          await fadeGainTo(voice.gainNode, 0, ms);
        } else {
          await fadeElementTo(voice.el, 0, ms);
        }
        voice.el.pause();
        voice.el.currentTime = 0;
      } catch {
        /* ignore */
      }
    })();
  }
}

function untrackSfx(el: HTMLAudioElement, tag: SfxFlowTag) {
  trackedByTag.get(tag)?.delete(el);
}

/** Block auto dungeon resume while a narrated SFX flow runs. */
export function setMusicFlowBlocked(blocked: boolean) {
  musicFlowBlocked = blocked;
  if (!blocked && pendingMusicId !== null) {
    const id = pendingMusicId;
    pendingMusicId = null;
    if (sceneAllowsMusic(id)) setMusic(id);
  }
  notifyMusicFlowListeners();
}

const musicFlowListeners = new Set<() => void>();

/** Subscribe to flow-block changes (MusicDirector re-sync). */
export function subscribeMusicFlow(listener: () => void): () => void {
  musicFlowListeners.add(listener);
  return () => musicFlowListeners.delete(listener);
}

function notifyMusicFlowListeners() {
  for (const listener of musicFlowListeners) listener();
}

/** Request looping music once flow is idle (stores if blocked). */
export function requestMusicWhenFlowReady(id: MusicId) {
  if (!sceneAllowsMusic(id)) {
    pendingMusicId = null;
    return;
  }
  if (musicFlowBlocked) {
    pendingMusicId = id;
    return;
  }
  pendingMusicId = null;
  setMusic(id);
}

export function isMusicFlowBlocked(): boolean {
  return musicFlowBlocked;
}

/** Play a one-shot and track it for fade / wait (stingers, level up, rest). */
export function playTrackedSfx(id: SfxId | string, tag: SfxFlowTag): HTMLAudioElement | null {
  ensureUnlockListeners();
  ensureAudioManifest();
  const path = pickPath(sfxTable[id]);
  if (!path) return null;
  const url = resolvePlayPath(path);
  const vol = sfxVolumeFor(id);
  const el = schedulePoolPlay(url, (voice) => {
    try {
      voice.currentTime = 0;
    } catch {
      /* ignore */
    }
    if (vol <= 1) {
      voice.volume = vol;
      void voice.play().catch(() => {});
    } else {
      playElementAtGain(voice, vol);
    }
  });
  if (!el) return null;
  let set = trackedByTag.get(tag);
  if (!set) {
    set = new Set();
    trackedByTag.set(tag, set);
  }
  set.add(el);
  const drop = () => untrackSfx(el, tag);
  el.addEventListener('ended', drop, { once: true });
  el.addEventListener('error', drop, { once: true });
  return el;
}

export function whenSfxEnds(el: HTMLAudioElement): Promise<void> {
  if (el.ended) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => resolve();
    el.addEventListener('ended', done, { once: true });
    el.addEventListener('error', done, { once: true });
  });
}

/** Fade out and stop all tracked SFX for a tag. */
export async function fadeOutSfxTag(tag: SfxFlowTag, ms = 250): Promise<void> {
  const set = trackedByTag.get(tag);
  if (!set || set.size === 0) return;
  const els = [...set];
  await Promise.all(
    els.map(async (el) => {
      try {
        await fadeElementTo(el, 0, ms);
        el.pause();
      } catch {
        /* ignore */
      }
      untrackSfx(el, tag);
    }),
  );
  trackedByTag.delete(tag);
}

/** Wait until every tracked element for a tag has ended. */
export async function waitForSfxTagEnd(tag: SfxFlowTag, timeoutMs = 12000): Promise<void> {
  const set = trackedByTag.get(tag);
  if (!set || set.size === 0) return;
  const els = [...set];
  await Promise.race([
    Promise.all(els.map(whenSfxEnds)),
    new Promise<void>((resolve) => window.setTimeout(resolve, timeoutMs)),
  ]);
}

/** Cancel a pending `scheduleMusicAfterStinger` timer. */
export function cancelPendingMusicResume() {
  pendingMusicCancel?.();
  pendingMusicCancel = null;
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
    unlocked = false;
    ensureUnlockListeners();
    return false;
  }
  unlocked = true;
  currentEl = el;
  current = id;
  await fadeTo(el, Math.min(1, musicTargetVolume(id)), FADE_MS);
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
    if (current === desired && currentEl && !currentEl.paused) {
      currentEl.volume = Math.min(1, musicTargetVolume(desired));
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
  ensureAudioManifest();
  if (desired === id) {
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
  ensureAudioManifest();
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
  volume = clamp01(v);
  if (currentEl && current && enabled && !fading) {
    currentEl.volume = Math.min(1, musicTargetVolume(current));
  }
}

export function musicTrackForScene(scene: string): MusicId | null {
  switch (scene) {
    case 'start':
    case 'creation':
    case 'map-editor':
      return 'menu';
    case 'sound-tool':
      return null;
    case 'dungeon':
      return 'dungeon';
    case 'combat':
      return 'combat';
    default:
      return null;
  }
}

function pickPath(entry: AudioEntry | undefined): string | null {
  if (!entry) return null;
  if (typeof entry === 'string') return entry || null;
  if (entry.length === 0) return null;
  return entry[Math.floor(Math.random() * entry.length)]!;
}

function categorySfxVolume(id: string): number {
  if (id === 'stinger_victory' || id === 'stinger_wipe') return STINGER_VOLUME;
  if (
    id === 'ui_click'
    || id === 'ui_open'
    || id === 'ui_menu_select'
    || id === 'ui_hover'
    || id === 'ui_typewriter'
    || id === 'ui_dialogue_typewriter'
    || id === 'shop_stage'
    || id === 'shop_unstage'
    || id === 'shop_deal'
    || id === 'shop_close'
    || id === 'shop_error'
  ) return UI_VOLUME;
  if (id === 'step_stone') return STEP_VOLUME;
  if (id === 'dungeon_ambient') return SFX_VOLUME * 0.55;
  if (id.includes('_presence')) return SFX_VOLUME * 0.72;
  return SFX_VOLUME;
}

function sfxVolumeFor(id: string): number {
  if (id in volumeTable) return volumeTable[id]!;
  return categorySfxVolume(id);
}

/** Music bed target = master × per-track gain (gain defaults to 1). */
function musicTargetVolume(id: MusicId): number {
  if (!enabled) return 0;
  const gain = id in volumeTable ? volumeTable[id]! : 1;
  return volume * gain;
}

/** Resume looping music near the end of a stinger (timing from file metadata). */
export function scheduleMusicAfterStinger(
  stingerId: 'stinger_victory' | 'stinger_wipe',
  musicId: MusicId,
  leadMs = VICTORY_STINGER_LEAD_MS,
): () => void {
  const path = pickPath(sfxTable[stingerId]) ?? SFX_DEFAULTS[stingerId];
  const probe = new Audio(typeof path === 'string' ? path : path[0]!);
  let timer: number | undefined;
  let cancelled = false;

  const schedule = (durationSec: number) => {
    if (cancelled) return;
    const delay = Math.max(0, durationSec * 1000 - leadMs);
    timer = window.setTimeout(() => {
      if (!cancelled) requestMusicWhenFlowReady(musicId);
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

  pendingMusicCancel?.();
  pendingMusicCancel = () => {
    cancelled = true;
    if (timer !== undefined) window.clearTimeout(timer);
  };

  return pendingMusicCancel;
}

const previewOneShots = new Set<HTMLAudioElement>();

/** Single looping one-shot bus (cutscene typewriter, etc.). */
let loopEl: HTMLAudioElement | null = null;
let loopId: string | null = null;

export function stopLoopSfx(id?: string) {
  if (id && loopId !== id) return;
  if (loopEl) {
    try {
      loopEl.pause();
      loopEl.currentTime = 0;
    } catch {
      /* ignore */
    }
  }
  loopEl = null;
  loopId = null;
}

/** Start (or restart) a looping SFX slot. No-op if unbound. */
export function startLoopSfx(id: string): boolean {
  ensureUnlockListeners();
  ensureAudioManifest();
  const path = pickPath(sfxTable[id]);
  if (!path) {
    stopLoopSfx();
    return false;
  }
  if (loopId === id && loopEl && !loopEl.paused) {
    return true;
  }
  stopLoopSfx();
  const el = new Audio(resolvePlayPath(path));
  el.loop = true;
  warmPath(path);
  loopEl = el;
  loopId = id;
  const vol = sfxVolumeFor(id);
  if (vol <= 1) {
    el.volume = vol;
    void el.play().catch(() => {
      if (loopEl === el) {
        loopEl = null;
        loopId = null;
      }
    });
  } else {
    playElementAtGain(el, vol);
  }
  return true;
}

function trackPreview(el: HTMLAudioElement) {
  previewOneShots.add(el);
  const drop = () => {
    previewOneShots.delete(el);
    el.removeEventListener('ended', drop);
    el.removeEventListener('error', drop);
  };
  el.addEventListener('ended', drop);
  el.addEventListener('error', drop);
}

/** Stop music bed + all sound-tool / path previews. */
export function stopAllSounds() {
  stopLoopSfx();
  cancelPendingMusicResume();
  clearPendingFlowMusic();
  for (const tag of ['stinger', 'celebration', 'rest'] as SfxFlowTag[]) {
    void fadeOutSfxTag(tag, 60);
  }
  musicFlowBlocked = false;
  pendingMusicId = null;
  for (const el of previewOneShots) {
    try {
      el.pause();
      el.currentTime = 0;
    } catch {
      /* ignore */
    }
  }
  previewOneShots.clear();
  desired = null;
  void stopCurrent(120);
}

/** Play any bound path (tool preview / ad-hoc). */
export function playAudioPath(path: string, vol = SFX_VOLUME) {
  ensureUnlockListeners();
  playWarmedPath(path, vol);
}

/** Effective preview loudness for a catalog slot (slider + manifest; music × master). */
export function slotPreviewVolume(id: string, kind: 'sfx' | 'music' = 'sfx'): number {
  if (kind === 'music') return musicTargetVolume(id as MusicId);
  return getSlotVolume(id, 'sfx');
}

/** Sound-tool preview at the selected slot's volume (tracked for Stop). */
export function playSlotPreview(
  path: string,
  slotId: string,
  kind: 'sfx' | 'music' = 'sfx',
): boolean {
  ensureUnlockListeners();
  warmPath(path);
  const el = new Audio(resolvePlayPath(path));
  trackPreview(el);
  playElementAtGain(el, slotPreviewVolume(slotId, kind));
  return true;
}

/** Fire a one-shot SFX (overlaps allowed). Safe if autoplay is still locked. */
export function playSfx(id: SfxId | string) {
  ensureUnlockListeners();
  ensureAudioManifest();
  const path = pickPath(sfxTable[id]);
  if (!path) return false;
  return playWarmedPath(path, sfxVolumeFor(id));
}

/** One-shot with distance volume scale (0..1+) and stereo pan (−1..1). */
export function playSfxSpatial(
  id: string,
  opts: { volumeScale: number; pan?: number },
): boolean {
  ensureUnlockListeners();
  ensureAudioManifest();
  const path = pickPath(sfxTable[id]);
  if (!path) return false;
  const scale = Math.max(0, opts.volumeScale);
  if (scale <= 0.001) return false;
  return playWarmedPath(path, sfxVolumeFor(id) * scale, opts.pan);
}

/** True when the slot has a non-empty binding in the live table / manifest. */
export function isSfxBound(id: string): boolean {
  ensureAudioManifest();
  return pickPath(sfxTable[id]) != null;
}

/** Preview a catalog slot (wired or planned) by live binding. */
export function playSfxSlot(id: string) {
  ensureUnlockListeners();
  ensureAudioManifest();
  const path = pickPath(sfxTable[id]);
  if (!path) return false;
  warmPath(path);
  const el = new Audio(resolvePlayPath(path));
  const vol = sfxVolumeFor(id);
  if (vol <= 1) {
    el.volume = vol;
    trackPreview(el);
    void el.play().catch(() => {});
  } else {
    trackPreview(el);
    playElementAtGain(el, vol);
  }
  return true;
}

/** Hero weapon swing by grip / caster-weapon style. Falls back to melee_swing if slot unbound. */
export function playHeroSwingSfx(style: HeroSwingStyle = 'onehand') {
  if (style === 'staff') {
    if (!playSfx('melee_swing_staff')) playSfx('melee_swing');
    return;
  }
  if (style === 'dual') {
    if (!playSfx('melee_swing_dual')) playSfx('melee_swing');
    return;
  }
  if (style === 'twohand') {
    if (!playSfx('melee_swing_twohand')) playSfx('melee_swing');
    return;
  }
  playSfx('melee_swing');
}

/** Monster windup / strike cue when attacking heroes. Falls back to melee_swing. */
export function playMonsterAttackSfx(enemyType: string) {
  if (!playSfx(`monster_${enemyType}_attack`)) playSfx('melee_swing');
}

/** Unique impact when THIS monster is hit — falls back to melee_hit. */
export function playMonsterHitSfx(enemyType: string) {
  if (!playSfx(`monster_${enemyType}_hit`)) playSfx('melee_hit');
}

/** Monster critical hit cue — when THIS monster receives a crit (no-op until bound). */
export function playMonsterCritSfx(enemyType: string) {
  return playSfx(`monster_${enemyType}_crit`);
}

/** Monster special ability cue (no-op until bound). */
export function playMonsterAbilitySfx(enemyType: string) {
  return playSfx(`monster_${enemyType}_ability`);
}

/** Per-action special cue — falls back to generic ability slot. */
export function playMonsterActionAbilitySfx(enemyType: string, actionKind: string) {
  const id = `monster_${enemyType}_${actionKind}`;
  if (playSfx(id)) return true;
  return playMonsterAbilitySfx(enemyType);
}

/** Nearby-in-dungeon presence cue (optional per type). Tracked for combat fade-out. */
export function playMonsterPresenceSfx(
  enemyType: string,
  opts: { volumeScale: number; pan: number },
) {
  ensureUnlockListeners();
  ensureAudioManifest();
  const id = `monster_${enemyType}_presence`;
  const path = pickPath(sfxTable[id]);
  if (!path) return false;
  const scale = Math.max(0, opts.volumeScale);
  if (scale <= 0.001) return false;
  return playTrackedPresencePath(path, sfxVolumeFor(id) * scale, opts.pan);
}

/** One-shot for a spell id (`spell_magic-arrow`, …). Silent until bound. */
export function playSpellSfx(spellId: string) {
  return playSfx(`spell_${spellId}`);
}

/** Soft UI tick when hovering an item or characteristic tooltip. */
let lastHoverAt = 0;
let lastHoverKey = '';

export function playUiHoverSfx(key?: string) {
  const now = performance.now();
  if (key) {
    if (key === lastHoverKey && now - lastHoverAt < 120) return;
    lastHoverKey = key;
  }
  lastHoverAt = now;
  playSfx('ui_hover');
}

/** Cutscene caption typewriter — loops until stopTypewriterSfx(). */
export function startTypewriterSfx() {
  return startLoopSfx('ui_typewriter');
}

export function stopTypewriterSfx() {
  stopLoopSfx('ui_typewriter');
}

/** NPC dialogue typewriter (Bayun etc.) — own slot, rebindable in Sound Tool. */
export function startDialogueTypewriterSfx() {
  return startLoopSfx('ui_dialogue_typewriter');
}

export function stopDialogueTypewriterSfx() {
  stopLoopSfx('ui_dialogue_typewriter');
}

/** Impact SFX when a hero (or effect) hits an enemy. Crit: hit now, monster scream ~150ms later. */
const CRIT_SCREAM_DELAY_MS = 150;

export function playEnemyHurtSfx(enemyType: string, crit: boolean) {
  playMonsterHitSfx(enemyType);
  if (crit) {
    window.setTimeout(() => {
      playMonsterCritSfx(enemyType);
    }, CRIT_SCREAM_DELAY_MS);
  }
}

/** Hero takes damage: impact + gender vocalization (combat, traps, hazards). */
export function playHeroHurtSfx(gender: 'm' | 'f') {
  playSfx('melee_hit');
  playSfx(gender === 'f' ? 'enemy_hit_f' : 'enemy_hit_m');
}

/** Hero knocked unconscious: gender cry + KO sting together. */
export function playHeroKoSfx(gender: 'm' | 'f') {
  playSfx(gender === 'f' ? 'enemy_hit_f' : 'enemy_hit_m');
  playSfx('hero_ko');
}
