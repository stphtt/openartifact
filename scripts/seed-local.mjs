// Seeds an admin user and its Home dir into the LOCAL D1 database. `--local` is hard-coded on purpose.
import { spawnSync } from "node:child_process";
import { hashPassword } from "../src/crypto.js";
import { newId } from "../src/ids.js";

const [username, password] = process.argv.slice(2);
if (!username || !password) {
	console.error("usage: npm run seed -- <username> <password>");
	process.exit(1);
}
if (password.length < 8) {
	console.error("password must be at least 8 characters");
	process.exit(1);
}

const q = (s) => `'${s.replaceAll("'", "''")}'`;
const hash = await hashPassword(password);
const sql =
	`INSERT INTO users (username, password_hash, is_admin) VALUES (${q(username)}, ${q(hash)}, 1); ` +
	`INSERT INTO dirs (id, user_id, name, parent_id, is_home) ` +
	`VALUES (${q(newId())}, (SELECT id FROM users WHERE username = ${q(username)} COLLATE NOCASE), 'Home', NULL, 1);`;

const r = spawnSync("npx", ["wrangler", "d1", "execute", "openartifact", "--local", "--command", sql], { stdio: "inherit" });
process.exit(r.status ?? 1);
