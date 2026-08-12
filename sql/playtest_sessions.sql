-- Optional manual schema (api/playtest.ts also auto-creates on first ingest).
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
);

CREATE INDEX IF NOT EXISTS idx_playtest_player_id ON playtest_sessions (player_id);
CREATE INDEX IF NOT EXISTS idx_playtest_started_at ON playtest_sessions (started_at DESC);
