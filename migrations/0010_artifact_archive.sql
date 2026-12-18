ALTER TABLE artifacts ADD COLUMN archived_at TEXT;
ALTER TABLE artifacts ADD COLUMN archive_id TEXT;
ALTER TABLE artifacts ADD COLUMN archive_origin_dir_id TEXT;

CREATE INDEX idx_artifacts_archive ON artifacts(dir_id, archived_at);

CREATE TABLE artifact_mutation_claims (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
