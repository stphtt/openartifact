import { serializeArtifactMutations } from "./artifactMutations.js";
import { Hono } from "hono";
import { requireSession } from "./auth.js";
import { hashPassword, passwordIterations } from "./crypto.js";
import { newId } from "./ids.js";
import { isName, isSecret } from "./validate.js";

/** Shared key if it exists AND the caller owns it; null otherwise. @param {Ctx} c */
async function ownedSharedKey(c, id) {
	if (typeof id !== "string") return null;
	const row = await c.env.DB.prepare("SELECT * FROM shared_keys WHERE id = ?").bind(id).first();
	const user = c.get("user");
	if (!row || row.user_id !== user.id) return null;
	return row;
}
var sharedKeyApi = /** @type {Hono<AppEnv>} */ (new Hono());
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
		await c.env.DB.prepare("INSERT INTO shared_keys (id, user_id, name, password_hash) VALUES (?, ?, ?, ?)").bind(id, c.get("user").id, body.name, await hashPassword(body.password, passwordIterations(c.env))).run();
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
	const { results } = await c.env.DB.prepare("SELECT id, title, dir_id, archived_at FROM artifacts WHERE shared_key_id = ? ORDER BY content_updated_at DESC, id").bind(key.id).all();
	return c.json(results.map(({ archived_at, ...row }) => archived_at ? { ...row, archived: true } : row));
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
		if (body.password !== void 0) await c.env.DB.prepare("UPDATE shared_keys SET name = ?, password_hash = ?, updated_at = datetime('now') WHERE id = ?").bind(name, await hashPassword(body.password, passwordIterations(c.env)), key.id).run();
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
sharedKeyApi.delete("/:id", requireSession, serializeArtifactMutations, async (c) => {
	const key = await ownedSharedKey(c, c.req.param("id"));
	if (!key) return c.json({ error: "not found" }, 404);
	await c.env.DB.batch([c.env.DB.prepare("UPDATE artifacts SET visibility = 'private', shared_key_id = NULL, archive_id = CASE WHEN archived_at IS NOT NULL THEN lower(hex(randomblob(16))) END WHERE shared_key_id = ?").bind(key.id), c.env.DB.prepare("DELETE FROM shared_keys WHERE id = ?").bind(key.id)]);
	return c.body(null, 204);
});

export { ownedSharedKey, sharedKeyApi };
