-- Usernames are unique regardless of case: "Admin" and "admin" are the same account name.
CREATE UNIQUE INDEX idx_users_username_nocase ON users(username COLLATE NOCASE);
