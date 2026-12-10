-- Consolidated schema recovered from the live D1 database on 2026-12-11.
-- The original project had 7 migrations (0001_init .. 0007_home_root), all already
-- applied in production; their individual files were lost. This single file reproduces
-- the final schema for fresh/local databases. Production already records 0001_init.sql
-- as applied, so `wrangler d1 migrations apply --remote` will not re-run it.

CREATE TABLE users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  is_admin INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE tokens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  name TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE dirs (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
, parent_id TEXT REFERENCES dirs(id) ON DELETE CASCADE, is_home INTEGER NOT NULL DEFAULT 0);

CREATE TABLE artifacts (
  id TEXT PRIMARY KEY,
  dir_id TEXT NOT NULL REFERENCES dirs(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT '',
  r2_key TEXT NOT NULL,
  size INTEGER NOT NULL,
  content_updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
, visibility TEXT NOT NULL DEFAULT 'private' CHECK (visibility IN ('private','public','password')), password_hash TEXT, revision INTEGER NOT NULL DEFAULT 1, shared_key_id TEXT REFERENCES shared_keys(id));

CREATE INDEX idx_artifacts_dir ON artifacts(dir_id);

CREATE INDEX idx_dirs_user ON dirs(user_id);

CREATE TABLE artifact_files (
  artifact_id  TEXT NOT NULL REFERENCES artifacts(id) ON DELETE CASCADE,
  path         TEXT NOT NULL,
  r2_key       TEXT NOT NULL,
  size         INTEGER NOT NULL,
  content_type TEXT NOT NULL,
  updated_at   TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (artifact_id, path)
);

CREATE INDEX idx_dirs_parent ON dirs(parent_id);

CREATE TABLE shared_keys (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (user_id, name)
);

CREATE INDEX idx_shared_keys_user ON shared_keys(user_id);

CREATE INDEX idx_artifacts_shared_key ON artifacts(shared_key_id);

CREATE UNIQUE INDEX idx_dirs_home ON dirs(user_id) WHERE is_home = 1;
