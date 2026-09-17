/**
 * Vercel serverless ingest for playtest sessions.
 *
 * Setup (Vercel dashboard):
 * 1. Storage → Postgres → create database, link to project.
 * 2. Environment variables (Production):
 *    - POSTGRES_* — auto-injected when Postgres is linked
 *    - PLAYTEST_UPLOAD_SECRET — optional secret for trusted/manual imports
 * 3. Deploy. Table is created on first POST if missing.
 */
import { sql } from '@vercel/postgres';

const FESTIVAL_BUILD = 'vk-rpg@0.1.0/production-desktop';
const MAX_BODY_BYTES = 1_000_000;
const MAX_EVENTS = 2000;
const MAX_SESSION_AGE_MS = 120 * 24 * 60 * 60 * 1000;
const MAX_SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000;
const SESSION_ID_RE = /^\d{13}-[a-z0-9]{5,16}$/;
const PLAYER_ID_RE = /^(?:p-probe|p-[a-z0-9]{4,20}-[a-z0-9]{4,20})$/;
const EVENT_TYPES = new Set([
  'session_start',
  'session_end',
  'cutscene_end',
  'map_enter',
  'combat_start',
  'combat_end',
  'campfire_rest',
  'quest_update',
  'chest_open',
  'demo_complete',
  'shop_open',
  'shop_close',
  'shop_deal',
  'equip',
  'unequip',
  'level_up',
]);

interface PlaytestUploadBody {
  schema?: number;
  exportedAt?: number;
  playerId?: string;
  secret?: string;
  session?: {
    sessionId: string;
    playerId?: string;
    startedAt: number;
    endedAt?: number;
    endReason?: string;
    build?: string;
    partyStart?: unknown;
    events?: unknown[];
  };
}

type VercelReq = {
  method?: string;
  body?: PlaytestUploadBody;
  headers?: Record<string, string | string[] | undefined>;
};

type VercelRes = {
  status: (code: number) => VercelRes;
  json: (data: unknown) => void;
  setHeader?: (name: string, value: string) => void;
};

function applyCors(res: VercelRes) {
  res.setHeader?.('Access-Control-Allow-Origin', '*');
  res.setHeader?.('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader?.('Access-Control-Allow-Headers', 'Content-Type, x-playtest-secret');
}

let tableReady = false;

async function ensureTable() {
  if (tableReady) return;
  await sql`
    CREATE TABLE IF NOT EXISTS playtest_sessions (
      session_id TEXT PRIMARY KEY,
      player_id TEXT NOT NULL,
      started_at BIGINT NOT NULL,
      ended_at BIGINT,
      end_reason TEXT,
      build TEXT,
      party_start JSONB NOT NULL DEFAULT '[]'::jsonb,
      events JSONB NOT NULL DEFAULT '[]'::jsonb,
      exported_at BIGINT NOT NULL,
      received_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS idx_playtest_player_id ON playtest_sessions (player_id)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_playtest_started_at ON playtest_sessions (started_at DESC)`;
  tableReady = true;
}

function header(req: VercelReq, name: string): string | undefined {
  const raw = req.headers?.[name.toLowerCase()] ?? req.headers?.[name];
  if (typeof raw === 'string') return raw;
  if (Array.isArray(raw)) return raw[0];
  return undefined;
}

function hasValidSecret(req: VercelReq, body: PlaytestUploadBody): boolean {
  const secret = process.env.PLAYTEST_UPLOAD_SECRET;
  if (!secret) return false;
  const provided = body.secret ?? header(req, 'x-playtest-secret');
  return provided === secret;
}

function validTimestamp(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

function validatePayload(body: PlaytestUploadBody, trusted: boolean): string | null {
  const session = body.session;
  if (!session || !SESSION_ID_RE.test(session.sessionId)) return 'invalid_session_id';

  const playerId = body.playerId ?? session.playerId;
  if (!playerId || !PLAYER_ID_RE.test(playerId)) return 'invalid_player_id';

  if (!validTimestamp(session.startedAt)) return 'invalid_started_at';
  const now = Date.now();
  if (session.startedAt < now - MAX_SESSION_AGE_MS || session.startedAt > now + 60 * 60 * 1000) {
    return 'started_at_out_of_range';
  }
  if (session.endedAt !== undefined) {
    if (!validTimestamp(session.endedAt) || session.endedAt < session.startedAt) {
      return 'invalid_ended_at';
    }
    if (session.endedAt - session.startedAt > MAX_SESSION_DURATION_MS) {
      return 'session_too_long';
    }
  }

  if (!trusted && session.build !== FESTIVAL_BUILD) return 'unsupported_build';
  if (typeof session.build !== 'string' || session.build.length > 80) return 'invalid_build';
  if (session.endReason !== undefined &&
      (typeof session.endReason !== 'string' || session.endReason.length > 80)) {
    return 'invalid_end_reason';
  }
  if (!Array.isArray(session.partyStart) || session.partyStart.length > 8) {
    return 'invalid_party';
  }
  if (!Array.isArray(session.events) || session.events.length > MAX_EVENTS) {
    return 'invalid_events';
  }
  for (const event of session.events) {
    if (!event || typeof event !== 'object') return 'invalid_event';
    const candidate = event as { type?: unknown; t?: unknown; ts?: unknown; data?: unknown };
    if (typeof candidate.type !== 'string' || !EVENT_TYPES.has(candidate.type)) {
      return 'invalid_event_type';
    }
    if (typeof candidate.t !== 'number' || !Number.isFinite(candidate.t) || candidate.t < 0) {
      return 'invalid_event_time';
    }
    if (!validTimestamp(candidate.ts)) return 'invalid_event_timestamp';
    if (candidate.data !== undefined &&
        (!candidate.data || typeof candidate.data !== 'object' || Array.isArray(candidate.data))) {
      return 'invalid_event_data';
    }
  }

  if (body.exportedAt !== undefined && !validTimestamp(body.exportedAt)) {
    return 'invalid_exported_at';
  }
  try {
    if (Buffer.byteLength(JSON.stringify(body), 'utf8') > MAX_BODY_BYTES) return 'payload_too_large';
  } catch {
    return 'invalid_json';
  }
  return null;
}

export default async function handler(req: VercelReq, res: VercelRes) {
  applyCors(res);
  if (req.method === 'OPTIONS') {
    return res.status(204).json({ ok: true });
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'method_not_allowed' });
  }

  const body = req.body;
  if (!body?.session) {
    return res.status(400).json({ error: 'invalid_payload' });
  }

  const validationError = validatePayload(body, hasValidSecret(req, body));
  if (validationError) {
    const status = validationError === 'payload_too_large' ? 413 : 400;
    return res.status(status).json({ error: validationError });
  }

  const session = body.session;
  const playerId = body.playerId ?? session.playerId ?? 'unknown';
  const partyStart = session.partyStart ?? [];
  const events = session.events ?? [];

  try {
    await ensureTable();
    await sql`
      INSERT INTO playtest_sessions (
        session_id,
        player_id,
        started_at,
        ended_at,
        end_reason,
        build,
        party_start,
        events,
        exported_at
      ) VALUES (
        ${session.sessionId},
        ${playerId},
        ${session.startedAt},
        ${session.endedAt ?? null},
        ${session.endReason ?? null},
        ${session.build ?? ''},
        ${JSON.stringify(partyStart)},
        ${JSON.stringify(events)},
        ${body.exportedAt ?? Date.now()}
      )
      ON CONFLICT (session_id) DO UPDATE SET
        player_id = EXCLUDED.player_id,
        ended_at = EXCLUDED.ended_at,
        end_reason = EXCLUDED.end_reason,
        build = EXCLUDED.build,
        party_start = EXCLUDED.party_start,
        events = EXCLUDED.events,
        exported_at = EXCLUDED.exported_at,
        received_at = NOW()
    `;
    return res.status(200).json({ ok: true, sessionId: session.sessionId });
  } catch (err) {
    console.error('[playtest] ingest failed', err);
    return res.status(500).json({ error: 'db_error' });
  }
}
