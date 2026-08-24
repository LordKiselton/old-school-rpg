/**
 * Friends playtest telemetry — localStorage log, JSON export, Vercel API upload.
 *
 * Master switch: `PLAYTEST_TELEMETRY_ON` (default false). Desktop builds set
 * `VITE_PLAYTEST_TELEMETRY=true`. URL `?playtest_telemetry=1` also forces
 * collection (dev). Auto-upload POST to Neon ingest on session end.
 */
import type { Character } from '../party/character';
import type { ChestTier } from '../data/props';
import type { MapId } from '../world/maps';
import type { EnemyType } from '../data/enemies';

/** Flip to `true` when running a friends playtest cohort. */
export const PLAYTEST_TELEMETRY_ON = false;

const STORAGE_KEY = 'vk-rpg:playtest-log';
const PENDING_KEY = 'vk-rpg:playtest-pending';
const PLAYER_ID_KEY = 'vk-rpg:playtest-player-id';
const MAX_EVENTS = 2000;
/** Previous ended session + current. More copies can crowd out the game save. */
const MAX_PENDING = 2;
const BEACON_LIMIT = 60000;
/** Absolute ingest — required from Electron `file://` (relative `/api` does not exist). */
const DEFAULT_INGEST_URL = 'https://old-school-rpg.vercel.app/api/playtest';

export type PlaytestEventType =
  | 'session_start'
  | 'session_end'
  | 'cutscene_end'
  | 'map_enter'
  | 'combat_start'
  | 'combat_end'
  | 'campfire_rest'
  | 'quest_update'
  | 'chest_open'
  | 'demo_complete'
  | 'shop_open'
  | 'shop_close'
  | 'shop_deal'
  | 'equip'
  | 'unequip'
  | 'level_up';

export interface PlaytestPartySnap {
  name: string;
  classId: string;
  level: number;
  hpPct: number;
  status: string;
}

export interface PlaytestEvent {
  /** Ms since session start. */
  t: number;
  /** Wall-clock ms. */
  ts: number;
  type: PlaytestEventType;
  data?: Record<string, unknown>;
}

export interface PlaytestSession {
  sessionId: string;
  /** Stable browser-local id — links multiple sessions from one device. */
  playerId: string;
  startedAt: number;
  endedAt?: number;
  endReason?: string;
  build: string;
  partyStart: PlaytestPartySnap[];
  events: PlaytestEvent[];
}

export interface PlaytestExport {
  schema: 1;
  exportedAt: number;
  playerId: string;
  session: PlaytestSession;
}

interface PlaytestUploadPayload extends PlaytestExport {
  secret?: string;
}

function readUrlForce(): boolean {
  try {
    return new URLSearchParams(window.location.search).get('playtest_telemetry') === '1';
  } catch {
    return false;
  }
}

/** Whether events are recorded right now. */
export function isPlaytestTelemetryActive(): boolean {
  if (import.meta.env.VITE_PLAYTEST_TELEMETRY === 'false') return false;
  if (import.meta.env.VITE_PLAYTEST_TELEMETRY === 'true') return true;
  return PLAYTEST_TELEMETRY_ON || readUrlForce();
}

function buildExport(session: PlaytestSession): PlaytestExport {
  return {
    schema: 1,
    exportedAt: Date.now(),
    playerId: session.playerId,
    session,
  };
}

function uploadUrl(): string {
  const custom = import.meta.env.VITE_PLAYTEST_UPLOAD_URL;
  if (typeof custom === 'string' && custom.length > 0) return custom;
  try {
    if (typeof window !== 'undefined' && window.location.protocol === 'file:') {
      return DEFAULT_INGEST_URL;
    }
  } catch {
    /* ignore */
  }
  return '/api/playtest';
}

function readPending(): PlaytestSession[] {
  try {
    const raw = localStorage.getItem(PENDING_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as PlaytestSession[];
    return Array.isArray(parsed) ? parsed.filter((s) => s?.sessionId && Array.isArray(s.events)) : [];
  } catch {
    return [];
  }
}

function writePending(sessions: PlaytestSession[]) {
  try {
    localStorage.setItem(PENDING_KEY, JSON.stringify(sessions.slice(-MAX_PENDING)));
  } catch {
    /* quota — never throw into game code */
  }
}

function queuePending(session: PlaytestSession) {
  const next = readPending().filter((s) => s.sessionId !== session.sessionId);
  next.push(session);
  writePending(next);
}

function dropPending(sessionId: string) {
  writePending(readPending().filter((s) => s.sessionId !== sessionId));
}

function postSession(session: PlaytestSession, opts: { keepalive: boolean }): Promise<boolean> {
  const payload: PlaytestUploadPayload = buildExport(session);
  const secret = import.meta.env.VITE_PLAYTEST_UPLOAD_SECRET;
  if (typeof secret === 'string' && secret.length > 0) payload.secret = secret;
  const body = JSON.stringify(payload);
  const url = uploadUrl();
  const small = body.length < BEACON_LIMIT;

  if (opts.keepalive && small && typeof navigator !== 'undefined' && navigator.sendBeacon) {
    try {
      const blob = new Blob([body], { type: 'application/json' });
      if (navigator.sendBeacon(url, blob)) return Promise.resolve(false);
    } catch {
      /* fall through */
    }
  }

  return fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
    keepalive: opts.keepalive && small,
  })
    .then((res) => res.ok)
    .catch(() => false);
}

/** POST to the API. Pending local copy only if the session is ended/unloading, or the POST fails. */
export function uploadPlaytestSession(session: PlaytestSession, unloading = false): void {
  if (!isPlaytestTelemetryActive()) return;
  if (unloading || session.endedAt) queuePending(session);
  void postSession(session, { keepalive: unloading }).then((ok) => {
    if (ok) dropPending(session.sessionId);
    else queuePending(session);
  });
}

async function drainPending(): Promise<void> {
  if (!isPlaytestTelemetryActive()) return;
  const live = readSession();
  if (live) queuePending(live);
  for (const session of readPending()) {
    const ok = await postSession(session, { keepalive: false });
    if (ok) dropPending(session.sessionId);
  }
}

function flushPlaytestSession(): void {
  const session = readSession();
  if (session) uploadPlaytestSession(session);
}

function buildLabel(): string {
  const mode = import.meta.env.MODE ?? 'production';
  const desktop = typeof window !== 'undefined' && window.location.protocol === 'file:'
    ? '-desktop'
    : '';
  return `vk-rpg@0.1.0/${mode}${desktop}`;
}

function partySnapshot(party: Character[]): PlaytestPartySnap[] {
  return party.map((c) => ({
    name: c.name,
    classId: c.classId,
    level: c.level,
    hpPct: c.hpMax > 0 ? Math.round((c.hp / c.hpMax) * 1000) / 1000 : 0,
    status: c.status,
  }));
}

function avgHpPct(party: Character[]): number {
  if (party.length === 0) return 0;
  const sum = party.reduce((a, c) => a + (c.hpMax > 0 ? c.hp / c.hpMax : 0), 0);
  return Math.round((sum / party.length) * 1000) / 1000;
}

function readSession(): PlaytestSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PlaytestSession;
    if (!parsed?.sessionId || !Array.isArray(parsed.events)) return null;
    if (!parsed.playerId) parsed.playerId = getPlaytestPlayerId();
    return parsed;
  } catch {
    return null;
  }
}

function writeSession(session: PlaytestSession) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  } catch {
    /* quota / private mode */
  }
}

let active = false;

/** Persistent anonymous id for this browser (survives new runs). */
export function getPlaytestPlayerId(): string {
  try {
    const existing = localStorage.getItem(PLAYER_ID_KEY);
    if (existing) return existing;
    const id = `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(PLAYER_ID_KEY, id);
    return id;
  } catch {
    return 'unknown';
  }
}

function pushEvent(session: PlaytestSession, type: PlaytestEventType, data?: Record<string, unknown>) {
  const now = Date.now();
  session.events.push({
    t: now - session.startedAt,
    ts: now,
    type,
    data,
  });
  if (session.events.length > MAX_EVENTS) {
    session.events = session.events.slice(session.events.length - MAX_EVENTS);
  }
  writeSession(session);
}

/** Start (or replace) a session when a new party enters the dungeon. */
export function beginPlaytestSession(party: Character[]): void {
  if (!isPlaytestTelemetryActive()) return;
  const prev = readSession();
  if (prev && !prev.endedAt) {
    prev.endedAt = Date.now();
    prev.endReason = 'replaced';
    pushEvent(prev, 'session_end', { reason: 'replaced' });
    writeSession(prev);
    uploadPlaytestSession(prev);
  } else if (prev?.endedAt) {
    // Retry: tab-close upload often dies on a long demo run.
    uploadPlaytestSession(prev);
  }
  const session: PlaytestSession = {
    sessionId: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    playerId: getPlaytestPlayerId(),
    startedAt: Date.now(),
    build: buildLabel(),
    partyStart: partySnapshot(party),
    events: [],
  };
  active = true;
  writeSession(session);
  pushEvent(session, 'session_start', { party: session.partyStart, playerId: session.playerId });
}

/** Close the active session (menu, tab close, new game). */
export function endPlaytestSession(reason: string, unloading = false): void {
  if (!active && !readSession()) return;
  const session = readSession();
  if (!session || session.endedAt) {
    active = false;
    return;
  }
  session.endedAt = Date.now();
  session.endReason = reason;
  pushEvent(session, 'session_end', {
    reason,
    durationMs: session.endedAt - session.startedAt,
  });
  writeSession(session);
  active = false;
  uploadPlaytestSession(session, unloading);
}

/** Low-level event — no-op when telemetry is off. */
export function logPlaytest(type: PlaytestEventType, data?: Record<string, unknown>): void {
  if (!isPlaytestTelemetryActive()) return;
  const session = readSession();
  if (!session || session.endedAt) return;
  pushEvent(session, type, data);
}

export function logPlaytestMapEnter(from: MapId, to: MapId): void {
  logPlaytest('map_enter', { from, to });
  flushPlaytestSession();
}

export function logPlaytestCutsceneEnd(id: string): void {
  logPlaytest('cutscene_end', { id });
}

export function logPlaytestCombatStart(
  mapId: MapId,
  enemyTypes: EnemyType[],
  party: Character[],
  surprise: boolean,
): void {
  logPlaytest('combat_start', {
    zone: mapId,
    enemies: enemyTypes,
    size: enemyTypes.length,
    surprise,
    party: partySnapshot(party),
    avgHpPct: avgHpPct(party),
    avgLevel: party.length
      ? Math.round((party.reduce((a, c) => a + c.level, 0) / party.length) * 10) / 10
      : 0,
  });
}

export function logPlaytestCombatEnd(
  outcome: 'victory' | 'wipe',
  mapId: MapId,
  enemyTypes: EnemyType[],
  party: Character[],
  round: number,
  startedAt: number,
): void {
  logPlaytest('combat_end', {
    outcome,
    zone: mapId,
    enemies: enemyTypes,
    round,
    durationMs: Math.round(performance.now() - startedAt),
    party: partySnapshot(party),
    avgHpPct: avgHpPct(party),
    ko: party.filter((c) => c.status !== 'ok').length,
  });
  flushPlaytestSession();
}

export function logPlaytestCampfire(mapId: MapId, party: Character[], rationsLeft: number): void {
  logPlaytest('campfire_rest', {
    zone: mapId,
    rationsLeft,
    party: partySnapshot(party),
    avgHpPct: avgHpPct(party),
  });
  flushPlaytestSession();
}

export function logPlaytestQuest(questId: string, status: string, stageIdx?: number): void {
  logPlaytest('quest_update', { questId, status, stageIdx });
}

export function logPlaytestChest(mapId: MapId, tier: ChestTier | undefined, itemCount: number, gold: number): void {
  logPlaytest('chest_open', { zone: mapId, tier: tier ?? 'common', itemCount, gold });
}

export function logPlaytestDemoComplete(): void {
  logPlaytest('demo_complete', {});
  flushPlaytestSession();
}

export function logPlaytestShopOpen(
  vendorId: string,
  zone: string,
  gold: number,
): void {
  logPlaytest('shop_open', { vendorId, zone, gold });
}

export function logPlaytestShopClose(vendorId: string, zone: string): void {
  logPlaytest('shop_close', { vendorId, zone });
}

export function logPlaytestShopDeal(data: {
  vendorId: string;
  zone: string;
  sell: { itemId: string; count: number }[];
  buy: { itemId: string; count: number }[];
  sellGold: number;
  buyGold: number;
  netCost: number;
  goldAfter: number;
}): void {
  logPlaytest('shop_deal', data);
  flushPlaytestSession();
}

export function logPlaytestEquip(
  heroId: string,
  heroName: string,
  itemId: string,
  slot: string,
): void {
  logPlaytest('equip', { heroId, heroName, itemId, slot });
}

export function logPlaytestUnequip(
  heroId: string,
  heroName: string,
  itemId: string,
  slot: string,
): void {
  logPlaytest('unequip', { heroId, heroName, itemId, slot });
}

export function logPlaytestLevelUp(heroName: string, level: number, zone: string): void {
  logPlaytest('level_up', { heroName, level, zone });
}

export function hasPlaytestLog(): boolean {
  const s = readSession();
  return !!s && s.events.length > 0;
}

export function getPlaytestExport(): PlaytestExport | null {
  const session = readSession();
  if (!session) return null;
  return buildExport(session);
}

/** Download JSON file for Google Form / offline analysis. */
export function downloadPlaytestLog(): boolean {
  const payload = getPlaytestExport();
  if (!payload) return false;
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  a.href = url;
  a.download = `playtest-${stamp}-${payload.playerId}-${payload.session.sessionId}.json`;
  a.click();
  URL.revokeObjectURL(url);
  return true;
}

export function clearPlaytestLog(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
  active = false;
}

/** Tab / window close — best-effort end. On next visit we drain pending until the server ACKs. */
export function installPlaytestLifecycleHooks(): void {
  if (typeof window === 'undefined') return;
  if (isPlaytestTelemetryActive()) {
    const existing = readSession();
    if (existing && !existing.endedAt) active = true;
    void drainPending();
  }
  const onLeave = () => {
    if (isPlaytestTelemetryActive()) endPlaytestSession('close', true);
  };
  window.addEventListener('pagehide', onLeave);
  window.addEventListener('beforeunload', onLeave);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushPlaytestSession();
  });
  // Electron shell calls this on window close so the last POST is not dropped.
  (window as Window & { __endPlaytestSession?: () => void }).__endPlaytestSession = onLeave;
}
