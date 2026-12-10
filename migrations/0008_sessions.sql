-- Server-side sessions. The cookie carries a random id; only its SHA-256 is stored, like bot tokens.
-- Deleting a row (logout) or all of a user's rows (password change/reset) revokes immediately.
CREATE TABLE sessions (
  id_hash    TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at INTEGER NOT NULL
);

CREATE INDEX idx_sessions_user ON sessions(user_id);
