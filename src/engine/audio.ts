/**
 * Background music bus + one-shot SFX.
 * Music: one looping track at a time; crossfades on switch.
 * Audio unlocks on the first user gesture (browser autoplay policy).
 *
 * Paths default here, then overlay `public/audio/manifest.json` (sound tool).
 */
export type MusicId = 'menu' | 'dungeon' | 'combat' | 'campfire';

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
  | 'spell_cast'
  | 'spell_impact'
  | 'spell_heal'
  | 'stinger_victory'
  | 'stinger_wipe'
  | 'quest_start'
  | 'quest_complete'
  | 'item_equip'
  | 'level_up'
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
  door_open: '/audio/sfx/sfx_door_open.ogg',
  door_locked: '/audio/sfx/sfx_door_locked.ogg',
  chest_open: '/audio/sfx/sfx_chest_open.ogg',
  step_stone: [
    '/audio/sfx/sfx_step_stone_01.ogg',
    '/audio/sfx/sfx_step_stone_02.ogg',
    '/audio/sfx/sfx_step_stone_03.ogg',
  ],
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
  spell_cast: '/audio/sfx/sfx_spell_cast.wav',
  spell_impact: '/audio/sfx/sfx_spell_impact.ogg',
  spell_heal: '/audio/sfx/sfx_spell_heal.ogg',
  stinger_victory: '/audio/music/mus_stinger_victory.ogg',
  stinger_wipe: '/audio/music/mus_stinger_wipe.ogg',
  // Bound via sound tool / manifest — silent until integrated.
  quest_start: '',
  quest_complete: '',
  item_equip: '',
  level_up: '/audio/sfx/sfx_level_up.ogg',
  hero_ko: '/audio/sfx/sfx_hero_ko.ogg',
  item_potion_drink: [
    '/audio/sfx/sfx_item_potion_drink.ogg',
    '/audio/sfx/sfx_item_potion_drink_01.ogg',
  ],
};

/** Live tables — mutated by `reloadAudioManifest()`. */
let tracks: Record<MusicId, string> = { ...TRACK_DEFAULTS };
let sfxTable: Record<string, AudioEntry> = { ...SFX_DEFAULTS };
/** Per-slot volume overrides 0..1 (from manifest). */
let volumeTable: Record<string, number> = {};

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
let manifestLoaded = false;

const cache = new Map<MusicId, HTMLAudioElement>();
/** Preloaded one-shot templates — clone on play for low-latency overlap. */
const sfxWarm = new Map<string, HTMLAudioElement>();

type ManifestFile = {
  version?: number;
  sfx?: Record<string, string | string[]>;
  music?: Record<string, string>;
  volume?: Record<string, number>;
};

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

function warmPath(path: string | null | undefined) {
  if (!path || typeof window === 'undefined' || sfxWarm.has(path)) return;
  const el = new Audio(path);
  el.preload = 'auto';
  try {
    el.load();
  } catch {
    /* ignore */
  }
  sfxWarm.set(path, el);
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

function playWarmedPath(path: string, vol: number): boolean {
  // Always construct a fresh element. cloneNode(HTMLAudioElement) is unreliable
  // in Chromium (play() rejects / silent), which made "warmed" SFX vanish.
  warmPath(path);
  const el = new Audio(path);
  el.volume = vol;
  void el.play().catch(() => {});
  return true;
}

function applyManifest(data: ManifestFile) {
  tracks = { ...TRACK_DEFAULTS };
  sfxTable = { ...SFX_DEFAULTS };
  volumeTable = {};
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
      if (typeof v === 'number' && Number.isFinite(v)) volumeTable[id] = clamp01(v);
    }
  }
  // Drop cached music elements so new paths are picked up.
  for (const [id, el] of cache) {
    const path = tracks[id];
    if (el.getAttribute('data-src') !== path) {
      el.pause();
      cache.delete(id);
    }
  }
  if (current && currentEl && desired === current) {
    // Force rebuild on next apply if path changed.
    const path = tracks[current];
    if (currentEl.getAttribute('data-src') !== path) {
      currentEl.pause();
      currentEl = null;
      current = null;
      void applyDesired();
    } else if (enabled && !fading) {
      currentEl.volume = musicTargetVolume(current);
    }
  }
  // Drop stale warm templates whose path is no longer referenced, then warm.
  const live = new Set<string>();
  for (const entry of Object.values(sfxTable)) {
    if (typeof entry === 'string') live.add(entry);
    else for (const p of entry) live.add(p);
  }
  for (const path of sfxWarm.keys()) {
    if (!live.has(path)) sfxWarm.delete(path);
  }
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

/** Category default before per-slot override (0..1). */
export function defaultSlotVolume(id: string, kind: 'sfx' | 'music'): number {
  if (kind === 'music') return 1;
  return categorySfxVolume(id);
}

/** Effective playback volume for a slot (0..1). Music = gain vs master. */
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
  else volumeTable[id] = clamp01(value);
  if (current && currentEl && current === id && enabled && !fading) {
    currentEl.volume = musicTargetVolume(current);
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
  let el = cache.get(id);
  if (el && el.getAttribute('data-src') === path) return el;
  if (el) {
    el.pause();
    cache.delete(id);
  }
  el = new Audio(path);
  el.loop = true;
  el.preload = 'auto';
  el.volume = 0;
  el.setAttribute('data-src', path);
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
    unlocked = false;
    ensureUnlockListeners();
    return false;
  }
  unlocked = true;
  currentEl = el;
  current = id;
  await fadeTo(el, musicTargetVolume(id), FADE_MS);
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
      currentEl.volume = musicTargetVolume(desired);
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
    currentEl.volume = musicTargetVolume(current);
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
  if (id === 'ui_click' || id === 'ui_open' || id === 'ui_menu_select') return UI_VOLUME;
  if (id === 'step_stone') return STEP_VOLUME;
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

const previewOneShots = new Set<HTMLAudioElement>();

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

/** Fire a one-shot SFX (overlaps allowed). Safe if autoplay is still locked. */
export function playSfx(id: SfxId | string) {
  ensureUnlockListeners();
  ensureAudioManifest();
  const path = pickPath(sfxTable[id]);
  if (!path) return false;
  return playWarmedPath(path, sfxVolumeFor(id));
}

/** Preview a catalog slot (wired or planned) by live binding. */
export function playSfxSlot(id: string) {
  ensureUnlockListeners();
  ensureAudioManifest();
  const path = pickPath(sfxTable[id]);
  if (!path) return false;
  warmPath(path);
  const el = new Audio(path);
  el.volume = sfxVolumeFor(id);
  trackPreview(el);
  void el.play().catch(() => {});
  return true;
}

/** Monster windup / strike cue when attacking heroes. Falls back to melee_swing. */
export function playMonsterAttackSfx(enemyType: string) {
  if (!playSfx(`monster_${enemyType}_attack`)) playSfx('melee_swing');
}

/** Monster critical hit cue — when THIS monster receives a crit (no-op until bound). */
export function playMonsterCritSfx(enemyType: string) {
  return playSfx(`monster_${enemyType}_crit`);
}

/** Monster special ability cue (no-op until bound). */
export function playMonsterAbilitySfx(enemyType: string) {
  return playSfx(`monster_${enemyType}_ability`);
}

const SPELL_ELEMENTS = ['fire', 'ice', 'lightning', 'poison', 'dark', 'light'] as const;
export type SpellSfxElement = (typeof SPELL_ELEMENTS)[number];

function isSpellSfxElement(v: string | undefined): v is SpellSfxElement {
  return !!v && (SPELL_ELEMENTS as readonly string[]).includes(v);
}

/**
 * Windup / cast cue by spell effect + element.
 * Heals use spell_heal; cleric buffs/shields/revive use spell_cast_holy → spell_cast.
 * Damage uses spell_cast_{element} → spell_cast.
 */
export function playSpellCastSfx(opts: { effect: string; element?: string }) {
  if (opts.effect === 'heal' || opts.effect === 'heal-all') {
    playSfx('spell_heal');
    return;
  }
  if (opts.effect === 'shield' || opts.effect === 'buff-attack' || opts.effect === 'revive') {
    if (!playSfx('spell_cast_holy')) playSfx('spell_cast');
    return;
  }
  const el = isSpellSfxElement(opts.element) ? opts.element : 'dark';
  if (!playSfx(`spell_cast_${el}`)) playSfx('spell_cast');
}

/** Damage spell impact by element → spell_impact_{element} → spell_impact. */
export function playSpellImpactSfx(element?: string) {
  const el = isSpellSfxElement(element) ? element : 'dark';
  if (!playSfx(`spell_impact_${el}`)) playSfx('spell_impact');
}

/** Impact SFX when a hero (or effect) hits an enemy. Crits use that monster's slot. */
export function playEnemyHurtSfx(enemyType: string, crit: boolean) {
  if (crit) {
    if (!playMonsterCritSfx(enemyType)) playSfx('melee_hit');
  } else {
    playSfx('melee_hit');
  }
}

/** Hero takes damage: impact + gender vocalization (combat, traps, hazards). */
export function playHeroHurtSfx(gender: 'm' | 'f') {
  playSfx('melee_hit');
  playSfx(gender === 'f' ? 'enemy_hit_f' : 'enemy_hit_m');
}
