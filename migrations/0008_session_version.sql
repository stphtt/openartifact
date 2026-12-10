-- Sessions carry this number; bumping it (password change/reset) signs the user out everywhere.
ALTER TABLE users ADD COLUMN session_version INTEGER NOT NULL DEFAULT 0;
