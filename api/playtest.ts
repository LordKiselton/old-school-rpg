/**
 * Vercel serverless ingest for playtest sessions.
 *
 * Setup (Vercel dashboard):
 * 1. Storage → Postgres → create database, link to project.
 * 2. Environment variables (Production):
 *    - POSTGRES_* — auto-injected when Postgres is linked
 *    - PLAYTEST_UPLOAD_SECRET — optional shared secret (same value as VITE_PLAYTEST_UPLOAD_SECRET)
 * 3. Deploy. Table is created on first POST if missing.
 */
import { sql } from '@vercel/postgres';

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

function authorized(req: VercelReq, body: PlaytestUploadBody): boolean {
  const secret = process.env.PLAYTEST_UPLOAD_SECRET;
  if (!secret) return true;
  const provided = body.secret ?? header(req, 'x-playtest-secret');
  return provided === secret;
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
  if (!body?.session?.sessionId) {
    return res.status(400).json({ error: 'invalid_payload' });
  }

  if (!authorized(req, body)) {
    return res.status(401).json({ error: 'unauthorized' });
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
