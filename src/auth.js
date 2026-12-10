import { Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { hashPassword, sha256Hex, sign, unsign, verifyPassword } from "./crypto.js";
import { newId } from "./ids.js";
import { deleteAllFiles } from "./storage.js";
import { isName, isPassword } from "./validate.js";

function toPublicUser(u) {
	return {
		id: u.id,
		username: u.username,
		is_admin: u.is_admin === 1
	};
}
var THIRTY_DAYS$1 = 2592e3;
/** `Secure` on every HTTPS request; left off only for plain-http local dev, where browsers would drop it. */
function cookieOptions(c, maxAge) {
	return {
		httpOnly: true,
		path: "/",
		maxAge,
		sameSite: "Lax",
		secure: new URL(c.req.url).protocol === "https:"
	};
}
/**
* True when the caller has exhausted the auth rate limit for `key`. Uses the AUTH_LIMITER
* rate-limit binding; when the binding is absent (older config, tests) nothing is limited.
*/
async function rateLimited(c, key) {
	const limiter = c.env.AUTH_LIMITER;
	if (!limiter) return false;
	const ip = c.req.header("cf-connecting-ip") ?? "unknown";
	const { success } = await limiter.limit({ key: `${key}:${ip}` });
	return !success;
}
/**
* Session value: "s:<userId>:<sessionVersion>:<issuedAtMs>", HMAC-signed. The issue time gives the
* session a server-enforced lifetime (the cookie's Max-Age is only a hint to the browser), and the
* version lets a password change or reset revoke every session the user has.
*/
async function issueSession(c, user) {
	const value = `s:${user.id}:${user.session_version}:${Date.now()}`;
	setCookie(c, "sess", await sign(value, c.env.SECRET), cookieOptions(c, THIRTY_DAYS$1));
}
function parseSession(value) {
	const parts = value.split(":");
	if (parts.length !== 4 || parts[0] !== "s") return null;
	const userId = Number(parts[1]);
	const version = Number(parts[2]);
	const issuedAt = Number(parts[3]);
	if (!Number.isInteger(userId) || !Number.isInteger(version) || !Number.isFinite(issuedAt)) return null;
	const age = Date.now() - issuedAt;
	if (age < -6e4 || age > THIRTY_DAYS$1 * 1e3) return null;
	return {
		userId,
		version
	};
}
/** Resolve the caller from a Bearer bot token or the `sess` cookie. Records which branch answered, so callers can gate session-only actions. */
async function getAuthUser(c) {
	const auth = c.req.header("authorization");
	if (auth?.startsWith("Bearer ")) {
		const token = auth.slice(7);
		if (!token.startsWith("artk_")) return null;
		const row = await c.env.DB.prepare("SELECT u.id, u.username, u.is_admin FROM tokens t JOIN users u ON u.id = t.user_id WHERE t.token_hash = ?").bind(await sha256Hex(token)).first();
		if (row) c.set("authKind", "token");
		return row ?? null;
	}
	const sess = getCookie(c, "sess");
	if (!sess) return null;
	const value = await unsign(sess, c.env.SECRET);
	const session = value === null ? null : parseSession(value);
	if (!session) return null;
	const row = await c.env.DB.prepare("SELECT id, username, is_admin, session_version FROM users WHERE id = ?").bind(session.userId).first();
	if (!row || row.session_version !== session.version) return null;
	c.set("authKind", "session");
	return row;
}
var requireUser = async (c, next) => {
	const user = await getAuthUser(c);
	if (!user) return c.json({ error: "unauthorized" }, 401);
	c.set("user", user);
	await next();
};
/**
* Like `requireUser`, but refuses anything other than a signed-in session: shared-key management
* requires signing in. Runs after the global `requireUser` on `/api/*`, so `authKind` is already
* set; failing closed on anything but `"session"` (not just `"token"`) means a future auth branch
* that forgets to set it is refused rather than admitted.
*/
var requireSession = async (c, next) => {
	if (c.get("authKind") !== "session") return c.json({ error: "managing shared keys requires signing in" }, 403);
	await next();
};
/** Same rule as `requireSession`, for account self-service (password, own tokens). */
var requireAccountSession = async (c, next) => {
	if (c.get("authKind") !== "session") return c.json({ error: "this action requires signing in" }, 403);
	await next();
};
var requireAdmin = async (c, next) => {
	if (!c.get("user").is_admin) return c.json({ error: "forbidden" }, 403);
	await next();
};
/** Verified against when the username is unknown, so a miss costs the same PBKDF2 as a wrong password. */
var dummyHash;
var authRoutes = new Hono();
authRoutes.post("/api/login", async (c) => {
	if (await rateLimited(c, "login")) return c.json({ error: "Too many attempts, try again in a minute" }, 429);
	const body = await c.req.json().catch(() => null);
	const username = typeof body?.username === "string" ? body.username : "";
	const password = typeof body?.password === "string" ? body.password : "";
	const row = await c.env.DB.prepare("SELECT id, username, is_admin, password_hash, session_version FROM users WHERE username = ?").bind(username).first();
	if (!row) {
		dummyHash ??= await hashPassword(newId());
		await verifyPassword(password, dummyHash);
		return c.json({ error: "Wrong username or password" }, 401);
	}
	if (!await verifyPassword(password, row.password_hash)) return c.json({ error: "Wrong username or password" }, 401);
	await issueSession(c, row);
	return c.json(toPublicUser(row));
});
authRoutes.post("/api/logout", (c) => {
	deleteCookie(c, "sess", { path: "/" });
	return c.body(null, 204);
});
authRoutes.get("/api/me", async (c) => {
	const user = await getAuthUser(c);
	if (!user) return c.json({ error: "unauthorized" }, 401);
	return c.json(toPublicUser(user));
});
function newToken() {
	return `artk_${newId()}${newId()}`;
}
/** Optional token label: absent/null, or a valid name. Returns undefined when invalid. */
function tokenName(body) {
	const name = body && typeof body === "object" ? body.name : void 0;
	if (name === void 0 || name === null) return null;
	return isName(name) ? name : void 0;
}
/** Account self-service for the signed-in user. Mounted at /api/me, behind the global `requireUser`. */
var meApi = new Hono();
meApi.use("*", requireAccountSession);
/** Changes the caller's password and signs out every other session by bumping session_version. */
meApi.post("/password", async (c) => {
	if (await rateLimited(c, "password")) return c.json({ error: "Too many attempts, try again in a minute" }, 429);
	const body = await c.req.json().catch(() => null);
	if (typeof body?.current_password !== "string") return c.json({ error: "current_password and new_password required" }, 400);
	if (!isPassword(body.new_password)) return c.json({ error: "new password must be at least 8 characters" }, 400);
	const user = c.get("user");
	const row = await c.env.DB.prepare("SELECT password_hash FROM users WHERE id = ?").bind(user.id).first();
	if (!row || !await verifyPassword(body.current_password, row.password_hash)) return c.json({ error: "Wrong password" }, 401);
	const updated = await c.env.DB.prepare("UPDATE users SET password_hash = ?, session_version = session_version + 1 WHERE id = ? RETURNING id, session_version").bind(await hashPassword(body.new_password), user.id).first();
	await issueSession(c, updated);
	return c.body(null, 204);
});
meApi.get("/tokens", async (c) => {
	const { results } = await c.env.DB.prepare("SELECT id, name, created_at FROM tokens WHERE user_id = ? ORDER BY created_at, id").bind(c.get("user").id).all();
	return c.json(results);
});
meApi.post("/tokens", async (c) => {
	const name = tokenName(await c.req.json().catch(() => null));
	if (name === void 0) return c.json({ error: "invalid name" }, 400);
	const token = newToken();
	await c.env.DB.prepare("INSERT INTO tokens (user_id, token_hash, name) VALUES (?, ?, ?)").bind(c.get("user").id, await sha256Hex(token), name).run();
	return c.json({ token }, 201);
});
meApi.delete("/tokens/:id", async (c) => {
	const { meta } = await c.env.DB.prepare("DELETE FROM tokens WHERE id = ? AND user_id = ?").bind(Number(c.req.param("id")), c.get("user").id).run();
	if (meta.changes === 0) return c.json({ error: "not found" }, 404);
	return c.body(null, 204);
});
var userApi = new Hono();
userApi.use("*", requireAdmin);
userApi.get("/", async (c) => {
	const { results } = await c.env.DB.prepare("SELECT u.id, u.username, u.is_admin, u.created_at, (SELECT COUNT(*) FROM tokens t WHERE t.user_id = u.id) AS token_count FROM users u ORDER BY u.username COLLATE NOCASE").all();
	return c.json(results.map((u) => ({
		...toPublicUser(u),
		created_at: u.created_at,
		token_count: u.token_count
	})));
});
userApi.post("/", async (c) => {
	const body = await c.req.json().catch(() => null);
	if (!body || typeof body !== "object" || !body.username || !body.password) return c.json({ error: "username and password required" }, 400);
	if (!isName(body.username, 64)) return c.json({ error: "invalid username" }, 400);
	if (!isPassword(body.password)) return c.json({ error: "password must be at least 8 characters" }, 400);
	const passwordHash = await hashPassword(body.password);
	try {
		const [created] = await c.env.DB.batch([c.env.DB.prepare("INSERT INTO users (username, password_hash, is_admin) VALUES (?, ?, ?) RETURNING id, username").bind(body.username, passwordHash, body.is_admin ? 1 : 0), c.env.DB.prepare("INSERT INTO dirs (id, user_id, name, parent_id, is_home) SELECT ?, id, 'Home', NULL, 1 FROM users WHERE username = ?").bind(newId(), body.username)]);
		return c.json(created.results[0], 201);
	} catch (err) {
		if (err instanceof Error && err.message.includes("UNIQUE")) return c.json({ error: "username already exists" }, 409);
		throw err;
	}
});
/** Admin reset of another account: a new password (which signs that user out everywhere) and/or the admin flag. */
userApi.patch("/:id", async (c) => {
	const userId = Number(c.req.param("id"));
	const target = await c.env.DB.prepare("SELECT id, username, is_admin FROM users WHERE id = ?").bind(userId).first();
	if (!target) return c.json({ error: "not found" }, 404);
	const body = await c.req.json().catch(() => null);
	if (!body || typeof body !== "object") return c.json({ error: "invalid body" }, 400);
	if (body.password !== void 0 && !isPassword(body.password)) return c.json({ error: "password must be at least 8 characters" }, 400);
	if (body.is_admin !== void 0 && typeof body.is_admin !== "boolean") return c.json({ error: "is_admin must be a boolean" }, 400);
	if (body.is_admin === false && userId === c.get("user").id) return c.json({ error: "you cannot remove your own admin access" }, 400);
	const isAdmin = body.is_admin === void 0 ? target.is_admin : body.is_admin ? 1 : 0;
	if (body.password !== void 0) await c.env.DB.prepare("UPDATE users SET password_hash = ?, is_admin = ?, session_version = session_version + 1 WHERE id = ?").bind(await hashPassword(body.password), isAdmin, userId).run();
	else await c.env.DB.prepare("UPDATE users SET is_admin = ? WHERE id = ?").bind(isAdmin, userId).run();
	return c.json(toPublicUser({
		...target,
		is_admin: isAdmin
	}));
});
/** Deletes an account with everything it owns: stored objects first, then the rows (which cascade from users). */
userApi.delete("/:id", async (c) => {
	const userId = Number(c.req.param("id"));
	if (userId === c.get("user").id) return c.json({ error: "you cannot delete your own account" }, 400);
	if (!await c.env.DB.prepare("SELECT id FROM users WHERE id = ?").bind(userId).first()) return c.json({ error: "not found" }, 404);
	const { results } = await c.env.DB.prepare("SELECT a.id FROM artifacts a JOIN dirs d ON d.id = a.dir_id WHERE d.user_id = ?").bind(userId).all();
	await deleteAllFiles(c.env, results.map((r) => r.id));
	await c.env.DB.batch([c.env.DB.prepare("UPDATE artifacts SET shared_key_id = NULL WHERE dir_id IN (SELECT id FROM dirs WHERE user_id = ?)").bind(userId), c.env.DB.prepare("DELETE FROM users WHERE id = ?").bind(userId)]);
	return c.body(null, 204);
});
userApi.post("/:id/tokens", async (c) => {
	const userId = Number(c.req.param("id"));
	if (!await c.env.DB.prepare("SELECT id FROM users WHERE id = ?").bind(userId).first()) return c.json({ error: "not found" }, 404);
	const name = tokenName(await c.req.json().catch(() => null));
	if (name === void 0) return c.json({ error: "invalid name" }, 400);
	const token = newToken();
	await c.env.DB.prepare("INSERT INTO tokens (user_id, token_hash, name) VALUES (?, ?, ?)").bind(userId, await sha256Hex(token), name).run();
	return c.json({ token }, 201);
});
userApi.get("/:id/tokens", async (c) => {
	const userId = Number(c.req.param("id"));
	if (!await c.env.DB.prepare("SELECT id FROM users WHERE id = ?").bind(userId).first()) return c.json({ error: "not found" }, 404);
	const { results } = await c.env.DB.prepare("SELECT id, name, created_at FROM tokens WHERE user_id = ? ORDER BY created_at, id").bind(userId).all();
	return c.json(results);
});
var tokenApi = new Hono();
tokenApi.use("*", requireAdmin);
tokenApi.delete("/:id", async (c) => {
	const { meta } = await c.env.DB.prepare("DELETE FROM tokens WHERE id = ?").bind(Number(c.req.param("id"))).run();
	if (meta.changes === 0) return c.json({ error: "not found" }, 404);
	return c.body(null, 204);
});

export { authRoutes, cookieOptions, getAuthUser, meApi, rateLimited, requireSession, requireUser, tokenApi, userApi };
