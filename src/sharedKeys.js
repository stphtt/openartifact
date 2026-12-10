import { Hono } from "hono";
import { requireSession } from "./auth.js";
import { hashPassword } from "./crypto.js";
import { newId } from "./ids.js";
import { isName, isSecret } from "./validate.js";

/** Shared key if it exists AND the caller owns it; null otherwise. */
async function ownedSharedKey(c, id) {
	const row = await c.env.DB.prepare("SELECT * FROM shared_keys WHERE id = ?").bind(id).first();
	const user = c.get("user");
	if (!row || row.user_id !== user.id) return null;
	return row;
}
var sharedKeyApi = new Hono();
sharedKeyApi.get("/", async (c) => {
	const user = c.get("user");
	const { results } = await c.env.DB.prepare("SELECT k.id, k.name, k.created_at, k.updated_at, (SELECT COUNT(*) FROM artifacts a WHERE a.shared_key_id = k.id) AS artifact_count FROM shared_keys k WHERE k.user_id = ? ORDER BY k.name COLLATE NOCASE, k.id").bind(user.id).all();
	return c.json(results);
});
sharedKeyApi.post("/", requireSession, async (c) => {
	const body = await c.req.json().catch(() => null);
	if (!body?.name || !body?.password) return c.json({ error: "name and password required" }, 400);
	if (!isName(body.name) || !isSecret(body.password)) return c.json({ error: "invalid name or password" }, 400);
	const id = newId();
	try {
		await c.env.DB.prepare("INSERT INTO shared_keys (id, user_id, name, password_hash) VALUES (?, ?, ?, ?)").bind(id, c.get("user").id, body.name, await hashPassword(body.password)).run();
	} catch (err) {
		if (err instanceof Error && err.message.includes("UNIQUE")) return c.json({ error: "shared key name already in use" }, 409);
		throw err;
	}
	return c.json({
		id,
		name: body.name
	}, 201);
});
sharedKeyApi.get("/:id/artifacts", async (c) => {
	const key = await ownedSharedKey(c, c.req.param("id"));
	if (!key) return c.json({ error: "not found" }, 404);
	const { results } = await c.env.DB.prepare("SELECT id, title, dir_id FROM artifacts WHERE shared_key_id = ? ORDER BY content_updated_at DESC, id").bind(key.id).all();
	return c.json(results);
});
sharedKeyApi.patch("/:id", requireSession, async (c) => {
	const key = await ownedSharedKey(c, c.req.param("id"));
	if (!key) return c.json({ error: "not found" }, 404);
	const body = await c.req.json().catch(() => null);
	if (!body || typeof body !== "object") return c.json({ error: "invalid body" }, 400);
	if (body.password !== void 0 && body.password === "") return c.json({ error: "name and password required" }, 400);
	if (body.name !== void 0 && !isName(body.name) || body.password !== void 0 && !isSecret(body.password)) return c.json({ error: "invalid name or password" }, 400);
	const name = body.name ?? key.name;
	try {
		if (body.password !== void 0) await c.env.DB.prepare("UPDATE shared_keys SET name = ?, password_hash = ?, updated_at = datetime('now') WHERE id = ?").bind(name, await hashPassword(body.password), key.id).run();
		else await c.env.DB.prepare("UPDATE shared_keys SET name = ? WHERE id = ?").bind(name, key.id).run();
	} catch (err) {
		if (err instanceof Error && err.message.includes("UNIQUE")) return c.json({ error: "shared key name already in use" }, 409);
		throw err;
	}
	return c.json({
		id: key.id,
		name
	});
});
sharedKeyApi.delete("/:id", requireSession, async (c) => {
	const key = await ownedSharedKey(c, c.req.param("id"));
	if (!key) return c.json({ error: "not found" }, 404);
	await c.env.DB.batch([c.env.DB.prepare("UPDATE artifacts SET visibility = 'private', shared_key_id = NULL WHERE shared_key_id = ?").bind(key.id), c.env.DB.prepare("DELETE FROM shared_keys WHERE id = ?").bind(key.id)]);
	return c.body(null, 204);
});
/**
* Every dir summary's column list. `content_updated_at` is the newest artifact anywhere in the
* subtree; the walk is capped at MAX_DIR_DEPTH like every other recursive helper in this file.
*/
var DIR_COLUMNS = `d.id, d.name, d.parent_id, d.created_at, d.is_home, (SELECT COUNT(*) FROM artifacts a WHERE a.dir_id = d.id) AS artifact_count, (WITH RECURSIVE sub(id, n) AS (SELECT d.id, 1 UNION ALL SELECT c.id, sub.n + 1 FROM dirs c JOIN sub ON c.parent_id = sub.id WHERE sub.n < 5) SELECT MAX(a.content_updated_at) FROM artifacts a JOIN sub ON a.dir_id = sub.id) AS content_updated_at`;
/**
* Every recursive step carries a counter capped at MAX_DIR_DEPTH, so a walk terminates on any
* table contents — including a parent cycle that no legal write can produce but a corrupt row
* could. Termination must not depend on the data being well formed: a looping CTE would wedge
* every route touching that branch, with no way to repair it through the API.
*/
/** 1 for a root dir, 0 if the dir does not exist. */
async function dirDepth(db, id) {
	return (await db.prepare(`WITH RECURSIVE up(id, parent_id, n) AS (SELECT id, parent_id, 1 FROM dirs WHERE id = ? UNION ALL SELECT d.id, d.parent_id, up.n + 1 FROM dirs d JOIN up ON d.id = up.parent_id WHERE up.n < 5) SELECT MAX(n) AS depth FROM up`).bind(id).first())?.depth ?? 0;
}
/** Ancestors of the dir, root first, excluding the dir itself. */
async function ancestorDirs(db, id) {
	const { results } = await db.prepare(`WITH RECURSIVE up(id, parent_id, n) AS (SELECT id, parent_id, 0 FROM dirs WHERE id = ? UNION ALL SELECT d.id, d.parent_id, up.n + 1 FROM dirs d JOIN up ON d.id = up.parent_id WHERE up.n < 5 ) SELECT ${DIR_COLUMNS} FROM up JOIN dirs d ON d.id = up.id WHERE up.n > 0 ORDER BY up.n DESC`).bind(id).all();
	return results;
}
/** Ids of every dir below the given one, excluding it. */
async function descendantDirIds(db, id) {
	const { results } = await db.prepare(`WITH RECURSIVE down(id, n) AS (SELECT id, 1 FROM dirs WHERE parent_id = ? UNION ALL SELECT d.id, down.n + 1 FROM dirs d JOIN down ON d.parent_id = down.id WHERE down.n < 5) SELECT DISTINCT id FROM down`).bind(id).all();
	return results.map((r) => r.id).filter((child) => child !== id);
}
/**
* Renames and re-parents in one statement, refusing (false) when the new parent is the dir itself
* or sits inside its subtree. The guard has to live in the UPDATE: a separate read-then-write lets
* two concurrent moves each see a legal tree and together commit a cycle.
*/
async function updateDirPlacement(db, id, name, parentId) {
	return (await db.prepare(`WITH RECURSIVE down(id, n) AS (SELECT id, 1 FROM dirs WHERE id = ? UNION ALL SELECT d.id, down.n + 1 FROM dirs d JOIN down ON d.parent_id = down.id WHERE down.n < 5) UPDATE dirs SET name = ?, parent_id = ? WHERE id = ? AND (? IS NULL OR ? NOT IN (SELECT id FROM down))`).bind(id, name, parentId, id, parentId, parentId).run()).meta.changes > 0;
}
/** Levels the subtree occupies: 1 for a leaf. A move fits when depth(target) + height <= MAX_DIR_DEPTH. */
async function subtreeHeight(db, id) {
	return (await db.prepare(`WITH RECURSIVE down(id, n) AS (SELECT id, 1 FROM dirs WHERE id = ? UNION ALL SELECT d.id, down.n + 1 FROM dirs d JOIN down ON d.parent_id = down.id WHERE down.n < 5) SELECT MAX(n) AS height FROM down`).bind(id).first())?.height ?? 0;
}

export { DIR_COLUMNS, ancestorDirs, descendantDirIds, dirDepth, ownedSharedKey, sharedKeyApi, subtreeHeight, updateDirPlacement };
