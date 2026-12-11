-- Migration number: 0002    2026-03-30T00:00:00.000Z
-- Sessions table for KV fallback: if KV is exhausted or unavailable,
-- auth middleware reads from this table instead.

CREATE TABLE IF NOT EXISTS sessions (
  id         TEXT PRIMARY KEY,             -- UUID matching the KV key
  user_id    TEXT NOT NULL,
  expires_at INTEGER NOT NULL,             -- Unix timestamp (seconds)
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Helps the cleanup query (expired session purge) and lookup by expiry
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
