/**
 * Friends playtest telemetry — JSON event log in localStorage + export.
 *
 * Master switch: `PLAYTEST_TELEMETRY_ON` (default false). Flip to `true` before
 * a playtest cohort, or set `VITE_PLAYTEST_TELEMETRY=true` in `.env` when the
 * constant is on. URL `?playtest_telemetry=1` also forces collection (dev).
 */
import type { Character } from '../party/character';
import type { ChestTier } from '../data/props';
import type { MapId } from '../world/maps';
import type { EnemyType } from '../data/enemies';

/** Flip to `true` when running a friends playtest cohort. */
export const PLAYTEST_TELEMETRY_ON = false;

const STORAGE_KEY = 'vk-rpg:playtest-log';
const MAX_EVENTS = 2000;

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
  | 'demo_complete';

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
  session: PlaytestSession;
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
  if (!PLAYTEST_TELEMETRY_ON && !readUrlForce()) return false;
  if (import.meta.env.VITE_PLAYTEST_TELEMETRY === 'false') return false;
  return true;
}

function buildLabel(): string {
  const mode = import.meta.env.MODE ?? 'production';
  return `vk-rpg@0.0.1/${mode}`;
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
  }
  const session: PlaytestSession = {
    sessionId: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    startedAt: Date.now(),
    build: buildLabel(),
    partyStart: partySnapshot(party),
    events: [],
  };
  active = true;
  writeSession(session);
  pushEvent(session, 'session_start', { party: session.partyStart });
}

/** Close the active session (menu, tab close, new game). */
export function endPlaytestSession(reason: string): void {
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
}

export function logPlaytestCampfire(mapId: MapId, party: Character[], rationsLeft: number): void {
  logPlaytest('campfire_rest', {
    zone: mapId,
    rationsLeft,
    party: partySnapshot(party),
    avgHpPct: avgHpPct(party),
  });
}

export function logPlaytestQuest(questId: string, status: string, stageIdx?: number): void {
  logPlaytest('quest_update', { questId, status, stageIdx });
}

export function logPlaytestChest(mapId: MapId, tier: ChestTier | undefined, itemCount: number, gold: number): void {
  logPlaytest('chest_open', { zone: mapId, tier: tier ?? 'common', itemCount, gold });
}

export function logPlaytestDemoComplete(): void {
  logPlaytest('demo_complete', {});
}

export function hasPlaytestLog(): boolean {
  const s = readSession();
  return !!s && s.events.length > 0;
}

export function getPlaytestExport(): PlaytestExport | null {
  const session = readSession();
  if (!session) return null;
  return {
    schema: 1,
    exportedAt: Date.now(),
    session,
  };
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
  a.download = `playtest-${stamp}-${payload.session.sessionId}.json`;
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

/** Tab close — best-effort session end. */
export function installPlaytestLifecycleHooks(): void {
  if (typeof window === 'undefined') return;
  window.addEventListener('beforeunload', () => {
    if (isPlaytestTelemetryActive()) endPlaytestSession('close');
  });
}
