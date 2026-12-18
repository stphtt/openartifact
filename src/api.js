import { Hono } from "hono";
import { serializeArtifactMutations } from "./artifactMutations.js";
import { contentTypeFor, isKnownContentType, isZip, keyFor, normalizePath, parseBundle, prefixFor } from "./bundle.js";
import { hashPassword, passwordIterations, sign } from "./crypto.js";
import { DIR_COLUMNS, ancestorDirs, descendantDirIds, dirDepth, subtreeHeight, updateDirPlacement } from "./dirs.js";
import { newId } from "./ids.js";
import { PREVIEW_TTL_MS } from "./public.js";
import { chunks, deleteAllFiles, deleteKeys } from "./storage.js";
import { isName, isSecret } from "./validate.js";
import { ownedSharedKey } from "./sharedKeys.js";

var MAX_TITLE = 300;
var VISIBILITIES = {
	private: true,
	public: true,
	password: true
};
/** @param {Ctx} c */
async function resolveVisibility(c, visibility, password, sharedKeyId, current) {
	if (typeof visibility !== "string" || !VISIBILITIES[visibility]) return {
		ok: false,
		status: 400,
		error: "visibility must be private, public or password"
	};
	const vis = visibility;
	const hasPassword = password !== void 0;
	const hasSharedKey = sharedKeyId !== void 0;
	if (hasPassword && hasSharedKey) return {
		ok: false,
		status: 400,
		error: "use either a password or a shared key, not both"
	};
	if ((hasPassword || hasSharedKey) && vis !== "password") return {
		ok: false,
		status: 400,
		error: "password only applies to password visibility"
	};
	if (vis !== "password") return {
		ok: true,
		visibility: vis,
		password_hash: null,
		shared_key_id: null
	};
	if (hasSharedKey) {
		if (typeof sharedKeyId === "string") {
			const key = await ownedSharedKey(c, sharedKeyId);
			if (key) return {
				ok: true,
				visibility: vis,
				password_hash: null,
				shared_key_id: key.id
			};
			return {
				ok: false,
				status: 404
			};
		}
		return {
			ok: false,
			status: 400,
			error: "password required for password visibility"
		};
	}
	if (hasPassword && password !== "" && !isSecret(password)) return {
		ok: false,
		status: 400,
		error: "invalid password"
	};
	if (typeof password === "string" && password !== "") return {
		ok: true,
		visibility: vis,
		password_hash: await hashPassword(password, passwordIterations(c.env)),
		shared_key_id: null
	};
	if (!hasPassword && (current.password_hash || current.shared_key_id)) return {
		ok: true,
		visibility: vis,
		password_hash: current.password_hash,
		shared_key_id: current.shared_key_id
	};
	return {
		ok: false,
		status: 400,
		error: "password required for password visibility"
	};
}
/** Dir if it exists AND the caller owns it; null otherwise. Admin grants user management only, never access to other users' content. @param {Ctx} c */
async function ownedDir(c, dirId) {
	if (typeof dirId !== "string") return null;
	const row = await c.env.DB.prepare("SELECT * FROM dirs WHERE id = ?").bind(dirId).first();
	const user = c.get("user");
	if (!row || row.user_id !== user.id) return null;
	return row;
}
/** Artifact (joined with its dir's owner and, if attached, its shared key's name) if the caller owns it; null otherwise. @param {Ctx} c */
async function ownedArtifact(c, id, includeArchived = false) {
	if (typeof id !== "string") return null;
	const row = await c.env.DB.prepare("SELECT a.*, d.user_id, k.name AS shared_key_name FROM artifacts a JOIN dirs d ON d.id = a.dir_id LEFT JOIN shared_keys k ON k.id = a.shared_key_id WHERE a.id = ?").bind(id).first();
	const user = c.get("user");
	if (!row || row.user_id !== user.id || (!includeArchived && row.archived_at !== null)) return null;
	return row;
}
/** The caller's Home. Every user is seeded with one; its absence is a broken invariant, not a client mistake. @param {Ctx} c */
async function homeDir(c) {
	return c.env.DB.prepare("SELECT * FROM dirs WHERE user_id = ? AND is_home = 1").bind(c.get("user").id).first();
}
/** Folds the joined shared-key columns into the wire's `shared_key` object, or null when none is attached. */
function withSharedKey(row) {
	const { shared_key_id, shared_key_name, ...rest } = row;
	return {
		...rest,
		shared_key: shared_key_id ? {
			id: shared_key_id,
			name: shared_key_name
		} : null
	};
}
var ARTIFACT_LIST_COLUMNS = "a.id, a.title, a.visibility, a.revision, a.content_updated_at, a.size, a.shared_key_id, k.name AS shared_key_name, (SELECT COUNT(*) FROM artifact_files f WHERE f.artifact_id = a.id) AS files";
var dirApi = /** @type {Hono<AppEnv>} */ (new Hono());
dirApi.use("*", serializeArtifactMutations);
function dirSummary(r) {
	return {
		id: r.id,
		name: r.name,
		parent_id: r.parent_id,
		created_at: r.created_at,
		artifact_count: r.artifact_count,
		content_updated_at: r.content_updated_at,
		is_home: r.is_home === 1
	};
}
var DIR_SELECT = "SELECT " + DIR_COLUMNS + " FROM dirs d";
dirApi.get("/", async (c) => {
	const user = c.get("user");
	const sql = DIR_SELECT + " WHERE d.user_id = ? ORDER BY d.name COLLATE NOCASE, d.id";
	const { results } = await c.env.DB.prepare(sql).bind(user.id).all();
	return c.json(results.map(dirSummary));
});
dirApi.get("/:id", async (c) => {
	const owned = await ownedDir(c, c.req.param("id"));
	if (!owned) return c.json({ error: "not found" }, 404);
	const row = await c.env.DB.prepare(DIR_SELECT + " WHERE d.id = ?").bind(owned.id).first();
	if (!row) return c.json({ error: "not found" }, 404);
	const { results: artifacts } = await c.env.DB.prepare(`SELECT ${ARTIFACT_LIST_COLUMNS} FROM artifacts a LEFT JOIN shared_keys k ON k.id = a.shared_key_id WHERE a.dir_id = ? AND a.archived_at IS NULL ORDER BY a.content_updated_at DESC, a.id`).bind(owned.id).all();
	const { results: children } = await c.env.DB.prepare(DIR_SELECT + " WHERE d.parent_id = ? ORDER BY d.name COLLATE NOCASE, d.id").bind(owned.id).all();
	const ancestors = await ancestorDirs(c.env.DB, owned.id);
	return c.json({
		dir: dirSummary(row),
		ancestors: ancestors.map(dirSummary),
		children: children.map(dirSummary),
		artifacts: artifacts.map(withSharedKey)
	});
});
/** Storage facts for the owner. Each artifact owns the R2 prefix artifacts/<id>/; a dir is a D1 grouping. */
dirApi.get("/:id/stats", async (c) => {
	const owned = await ownedDir(c, c.req.param("id"));
	if (!owned) return c.json({ error: "not found" }, 404);
	const { results } = await c.env.DB.prepare("SELECT a.id, a.title, a.r2_key, a.size, a.revision, a.created_at, a.content_updated_at, a.shared_key_id, k.name AS shared_key_name FROM artifacts a LEFT JOIN shared_keys k ON k.id = a.shared_key_id WHERE a.dir_id = ? AND a.archived_at IS NULL ORDER BY a.created_at, a.id").bind(owned.id).all();
	const { results: files } = await c.env.DB.prepare("SELECT f.* FROM artifact_files f JOIN artifacts a ON a.id = f.artifact_id WHERE a.dir_id = ? AND a.archived_at IS NULL ORDER BY f.artifact_id, f.path").bind(owned.id).all();
	const filesByArtifact = /* @__PURE__ */ new Map();
	for (const f of files) {
		const list = filesByArtifact.get(f.artifact_id);
		if (list) list.push(f);
		else filesByArtifact.set(f.artifact_id, [f]);
	}
	return c.json({
		dir: {
			id: owned.id,
			name: owned.name,
			parent_id: owned.parent_id,
			created_at: owned.created_at
		},
		storage: {
			r2_key_prefix: "artifacts/",
			key_pattern: "artifacts/<artifactId>/<path>",
			d1_table: "artifact_files"
		},
		total_bytes: results.reduce((n, a) => n + Number(a.size), 0),
		artifacts: results.map((a) => ({
			...withSharedKey(a),
			files: (filesByArtifact.get(a.id) ?? []).map(({ path, r2_key, size, content_type }) => ({
				path,
				r2_key,
				size,
				content_type
			}))
		}))
	});
});
dirApi.post("/", async (c) => {
	const body = await c.req.json().catch(() => null);
	if (!body?.name) return c.json({ error: "name required" }, 400);
	if (!isName(body.name)) return c.json({ error: "invalid name" }, 400);
	if (body.parent_id != null && typeof body.parent_id !== "string") return c.json({ error: "invalid parent_id" }, 400);
	let parent;
	if (body.parent_id == null) {
		parent = await homeDir(c);
		if (!parent) return c.json({ error: "home dir missing" }, 500);
	} else {
		parent = await ownedDir(c, body.parent_id);
		if (!parent) return c.json({ error: "not found" }, 404);
	}
	if (await dirDepth(c.env.DB, parent.id) >= 5) return c.json({ error: `max dir depth is 5` }, 400);
	const id = newId();
	await c.env.DB.prepare("INSERT INTO dirs (id, user_id, name, parent_id) VALUES (?, ?, ?, ?)").bind(id, c.get("user").id, body.name, parent.id).run();
	return c.json({
		id,
		name: body.name,
		parent_id: parent.id
	}, 201);
});
dirApi.patch("/:id", async (c) => {
	const dir = await ownedDir(c, c.req.param("id"));
	if (!dir) return c.json({ error: "not found" }, 404);
	const body = await c.req.json().catch(() => null);
	if (!body || typeof body !== "object") return c.json({ error: "invalid body" }, 400);
	if (dir.is_home === 1) {
		if ("name" in body) return c.json({ error: "the Home dir cannot be renamed" }, 400);
		if ("parent_id" in body) return c.json({ error: "the Home dir cannot be moved" }, 400);
	}
	if (body.name !== void 0 && body.name !== null && !isName(body.name)) return c.json({ error: "invalid name" }, 400);
	if (body.parent_id != null && typeof body.parent_id !== "string") return c.json({ error: "invalid parent_id" }, 400);
	const name = body.name ?? dir.name;
	let parentId = dir.parent_id;
	if ("parent_id" in body) {
		let target;
		if (body.parent_id == null) {
			target = await homeDir(c);
			if (!target) return c.json({ error: "home dir missing" }, 500);
		} else {
			target = await ownedDir(c, body.parent_id);
			if (!target) return c.json({ error: "not found" }, 404);
		}
		if (target.id === dir.id || (await descendantDirIds(c.env.DB, dir.id)).includes(target.id)) return c.json({ error: "cannot move a dir into itself" }, 400);
		if (await dirDepth(c.env.DB, target.id) + await subtreeHeight(c.env.DB, dir.id) > 5) return c.json({ error: `max dir depth is 5` }, 400);
		parentId = target.id;
	}
	if (!await updateDirPlacement(c.env.DB, dir.id, name, parentId)) return c.json({ error: "cannot move a dir into itself" }, 400);
	return c.json({
		id: dir.id,
		name,
		parent_id: parentId
	});
});
dirApi.delete("/:id", async (c) => {
	const dir = await ownedDir(c, c.req.param("id"));
	if (!dir) return c.json({ error: "not found" }, 404);
	if (dir.is_home === 1) return c.json({ error: "the Home dir cannot be deleted" }, 400);
	const ids = [dir.id, ...await descendantDirIds(c.env.DB, dir.id)];
	const results = [];
	for (const part of chunks(ids)) {
		const { results: rows } = await c.env.DB.prepare(`SELECT id FROM artifacts WHERE archived_at IS NULL AND dir_id IN (${part.map(() => "?").join(",")})`).bind(...part).all();
		results.push(...rows);
	}
	if (ids.length - 1 + results.length > 0 && c.req.query("force") !== "1") return c.json({
		error: "dir not empty",
		dirs: ids.length - 1,
		artifacts: results.length
	}, 409);
	await deleteAllFiles(c.env, results.map((r) => r.id));
	await c.env.DB.prepare("DELETE FROM dirs WHERE id = ?").bind(dir.id).run();
	return c.body(null, 204);
});
/** Body → entries: a zip is unpacked, anything else is index.html. Caps are checked before any write. @returns {ParsedBundle} */
function entriesFromBody(body) {
	const bytes = new Uint8Array(body);
	if (bytes.length > 52428800) return {
		ok: false,
		status: 413,
		error: "artifact would exceed 50 MB"
	};
	if (isZip(bytes)) return parseBundle(bytes);
	if (bytes.length > 15728640) return {
		ok: false,
		status: 413,
		error: "file exceeds 15 MB: index.html"
	};
	return {
		ok: true,
		entries: [{
			path: "index.html",
			bytes,
			contentType: contentTypeFor("index.html")
		}],
		total: bytes.length
	};
}
/** Every content change funnels through here, so revision and content_updated_at cannot disagree. @param {Ctx} c */
function recomputeSize(c, artifactId) {
	return c.env.DB.prepare("UPDATE artifacts SET size = (SELECT COALESCE(SUM(size), 0) FROM artifact_files WHERE artifact_id = ?), content_updated_at = datetime('now'), revision = revision + 1 WHERE id = ?").bind(artifactId, artifactId);
}
/** @param {Ctx} c @returns {Promise<FileRow[]>} */
async function fileRows(c, artifactId) {
	const { results } = /** @type {D1Result<FileRow>} */ (await c.env.DB.prepare("SELECT * FROM artifact_files WHERE artifact_id = ? ORDER BY path").bind(artifactId).all());
	return results;
}
/**
* Puts objects, then records rows and the new total. With `replaceAll`, files the artifact had that
* are not in `entries` are dropped in the same step — the new content is fully stored BEFORE
* anything old is removed, so a failed replace leaves the previous version servable instead of an
* empty artifact.
*
* On a put failure only objects that did not exist before this call are removed: a key that was
* overwritten still has a row pointing at it, and deleting it would break a file that was fine.
* @param {Ctx} c
*/
async function writeFiles(c, artifactId, entries, replaceAll = false) {
	const existing = await fileRows(c, artifactId);
	const had = new Set(existing.map((f) => f.path));
	const attempted = [];
	try {
		for (let i = 0; i < entries.length; i += 10) {
			const settled = await Promise.allSettled(entries.slice(i, i + 10).map((e) => {
				attempted.push(e.path);
				return c.env.BUCKET.put(keyFor(artifactId, e.path), e.bytes, { httpMetadata: { contentType: e.contentType } });
			}));
			const failed = settled.find((r) => r.status === "rejected");
			if (failed) throw failed.reason;
		}
	} catch (err) {
		const fresh = attempted.filter((p) => !had.has(p)).map((p) => keyFor(artifactId, p));
		if (fresh.length > 0) await deleteKeys(c.env.BUCKET, fresh).catch((e) => console.error("rollback failed", e));
		throw err;
	}
	const incoming = new Set(entries.map((e) => e.path));
	const stale = replaceAll ? existing.filter((f) => !incoming.has(f.path)) : [];
	await c.env.DB.batch([
		...entries.map((e) => c.env.DB.prepare("INSERT INTO artifact_files (artifact_id, path, r2_key, size, content_type, updated_at) VALUES (?, ?, ?, ?, ?, datetime('now')) ON CONFLICT(artifact_id, path) DO UPDATE SET r2_key = excluded.r2_key, size = excluded.size, content_type = excluded.content_type, updated_at = excluded.updated_at").bind(artifactId, e.path, keyFor(artifactId, e.path), e.bytes.length, e.contentType)),
		...stale.map((f) => c.env.DB.prepare("DELETE FROM artifact_files WHERE artifact_id = ? AND path = ?").bind(artifactId, f.path)),
		recomputeSize(c, artifactId)
	]);
	if (stale.length > 0) await deleteKeys(c.env.BUCKET, stale.map((f) => f.r2_key)).catch((e) => console.error("stale object cleanup failed", e));
}
/** The path after "/files/" in the request, decoded and validated. @param {Ctx} c */
function filePathParam(c) {
	const raw = c.req.path.slice(c.req.path.indexOf("/files/") + 7);
	let decoded;
	try {
		decoded = decodeURIComponent(raw);
	} catch {
		return {
			raw,
			path: null
		};
	}
	return {
		raw,
		path: normalizePath(decoded)
	};
}
/** Creates an artifact from the request body inside `dir`, which the caller has already resolved as owned. @param {Ctx} c */
async function uploadInto(c, dir) {
	const sharedKeyName = c.req.query("shared_key");
	let sharedKeyId;
	if (sharedKeyName !== void 0) {
		const row = await c.env.DB.prepare("SELECT id FROM shared_keys WHERE user_id = ? AND name = ?").bind(dir.user_id, sharedKeyName).first();
		if (!row) return c.json({ error: "not found" }, 404);
		sharedKeyId = row.id;
	}
	const vis = await resolveVisibility(c, c.req.query("visibility") ?? "private", c.req.header("x-password") ?? c.req.query("password"), sharedKeyId, {
		password_hash: null,
		shared_key_id: null
	});
	if (!vis.ok) return vis.status === 404 ? c.json({ error: "not found" }, 404) : c.json({ error: vis.error }, 400);
	const parsed = entriesFromBody(await c.req.arrayBuffer());
	if (!parsed.ok) return c.json({ error: parsed.error }, parsed.status);
	const id = newId();
	const title = (c.req.query("title") ?? c.req.header("x-title") ?? "").slice(0, MAX_TITLE);
	await c.env.DB.prepare("INSERT INTO artifacts (id, dir_id, title, r2_key, size, visibility, password_hash, shared_key_id, revision) VALUES (?, ?, ?, ?, 0, ?, ?, ?, 0)").bind(id, dir.id, title, prefixFor(id), vis.visibility, vis.password_hash, vis.shared_key_id).run();
	try {
		await writeFiles(c, id, parsed.entries);
	} catch {
		await c.env.DB.prepare("DELETE FROM artifacts WHERE id = ?").bind(id).run();
		return c.json({ error: "storage write failed" }, 502);
	}
	return c.json({
		id,
		url: `/a/${id}`,
		files: parsed.entries.length,
		size: parsed.total
	}, 201);
}
dirApi.post("/:id/artifacts", async (c) => {
	const dir = await ownedDir(c, c.req.param("id"));
	if (!dir) return c.json({ error: "not found" }, 404);
	return uploadInto(c, dir);
});
var artifactApi = /** @type {Hono<AppEnv>} */ (new Hono());
artifactApi.use("*", serializeArtifactMutations);
/** Dirless upload: lands in the caller's Home, so a fresh account or bot token can publish without creating a dir first. */
artifactApi.post("/", async (c) => {
	const home = await homeDir(c);
	if (!home) return c.json({ error: "home dir missing" }, 500);
	return uploadInto(c, home);
});
/** The 20 artifacts whose content the caller most recently published or replaced, wherever they live. */
artifactApi.get("/recent", async (c) => {
	const { results } = await c.env.DB.prepare(`SELECT ${ARTIFACT_LIST_COLUMNS}, a.dir_id, d.name AS dir_name FROM artifacts a JOIN dirs d ON d.id = a.dir_id LEFT JOIN shared_keys k ON k.id = a.shared_key_id WHERE d.user_id = ? AND a.archived_at IS NULL ORDER BY a.content_updated_at DESC, a.created_at DESC, a.id LIMIT 20`).bind(c.get("user").id).all();
	return c.json(results.map(withSharedKey));
});
// The joined Home row both anchors ownership and supplies the fallback destination.
const ARCHIVE_DESTINATION = `
	LEFT JOIN dirs origin ON origin.id = a.archive_origin_dir_id AND origin.user_id = home.user_id
`;
function isArchiveId(value) {
	return typeof value === 'string' && /^[0-9a-f]{32}$/.test(value);
}
artifactApi.get('/archived', async (c) => {
	const { results } = await c.env.DB.prepare(`
		SELECT ${ARTIFACT_LIST_COLUMNS}, a.archived_at, a.archive_id,
			COALESCE(origin.id, home.id) AS restore_dir_id,
			COALESCE(origin.name, home.name) AS restore_dir_name,
			origin.id IS NULL AS original_dir_missing
		FROM artifacts a
		JOIN dirs home ON home.id = a.dir_id AND home.is_home = 1
		${ARCHIVE_DESTINATION}
		LEFT JOIN shared_keys k ON k.id = a.shared_key_id
		WHERE home.user_id = ? AND a.archived_at IS NOT NULL
		ORDER BY a.archived_at DESC, a.id
	`).bind(c.get('user').id).all();
	return c.json(results.map((row) => withSharedKey({ ...row, original_dir_missing: Boolean(row.original_dir_missing) })));
});
artifactApi.post('/:id/archive', async (c) => {
	const artifact = await ownedArtifact(c, c.req.param('id'), true);
	if (!artifact) return c.json({ error: 'not found' }, 404);
	if (artifact.archived_at !== null) return c.json({ error: 'artifact is already archived' }, 409);
	const home = await homeDir(c);
	if (!home) return c.json({ error: 'home dir missing' }, 500);
	const archiveId = crypto.randomUUID().replaceAll('-', '');
	const row = await c.env.DB.prepare(`
		UPDATE artifacts
		SET archive_origin_dir_id = dir_id, dir_id = ?, archived_at = datetime('now'), archive_id = ?
		WHERE id = ? AND dir_id = ? AND archived_at IS NULL
		RETURNING id, archive_id, archived_at
	`).bind(home.id, archiveId, artifact.id, artifact.dir_id).first();
	return row ? c.json(row) : c.json({ error: 'artifact changed' }, 409);
});
artifactApi.post('/:id/restore', async (c) => {
	const artifact = await ownedArtifact(c, c.req.param('id'), true);
	if (!artifact) return c.json({ error: 'not found' }, 404);
	const body = await c.req.json().catch(() => null);
	if (!isArchiveId(body?.archive_id) || (body.restore_dir_id !== undefined && typeof body.restore_dir_id !== 'string')) {
		return c.json({ error: 'invalid archive confirmation' }, 400);
	}
	if (artifact.archive_id !== body.archive_id) return c.json({ error: 'archive entry changed' }, 409);
	const destination = await c.env.DB.prepare(`
		SELECT COALESCE(origin.id, home.id) AS id FROM artifacts a
		JOIN dirs home ON home.id = a.dir_id AND home.is_home = 1
		${ARCHIVE_DESTINATION}
		WHERE a.id = ? AND home.user_id = ?
	`).bind(artifact.id, c.get('user').id).first();
	if (!destination) return c.json({ error: 'home dir missing' }, 500);
	if (body.restore_dir_id !== undefined && body.restore_dir_id !== destination.id) {
		return c.json({ error: 'restore destination changed' }, 409);
	}
	const row = await c.env.DB.prepare(`
		UPDATE artifacts SET dir_id = ?, archive_origin_dir_id = NULL, archived_at = NULL, archive_id = NULL
		WHERE id = ? AND dir_id = ? AND archive_id = ?
		RETURNING id, dir_id
	`).bind(destination.id, artifact.id, artifact.dir_id, body.archive_id).first();
	return row ? c.json(row) : c.json({ error: 'archive entry changed' }, 409);
});
artifactApi.get("/:id", async (c) => {
	const a = await ownedArtifact(c, c.req.param("id"));
	if (!a) return c.json({ error: "not found" }, 404);
	const { user_id, r2_key, password_hash, archived_at, archive_id, archive_origin_dir_id, ...meta } = a;
	const token = await sign(`${a.id}:${Date.now() + PREVIEW_TTL_MS}`, c.env.SECRET);
	return c.json({
		...withSharedKey(meta),
		files: (await fileRows(c, a.id)).length,
		url: `/a/${a.id}`,
		preview_url: `/preview/${token}/`
	});
});
artifactApi.put("/:id", async (c) => {
	const a = await ownedArtifact(c, c.req.param("id"));
	if (!a) return c.json({ error: "not found" }, 404);
	const body = await c.req.arrayBuffer();
	const parsed = entriesFromBody(body);
	if (!parsed.ok) return c.json({ error: parsed.error }, parsed.status);
	const replaceAll = isZip(new Uint8Array(body));
	if (!replaceAll && ((await fileRows(c, a.id)).filter((f) => f.path !== "index.html").reduce((n, f) => n + f.size, 0) + parsed.total > 52428800)) return c.json({ error: "artifact would exceed 50 MB" }, 413);
	try {
		await writeFiles(c, a.id, parsed.entries, replaceAll);
	} catch {
		return c.json({ error: "storage write failed" }, 502);
	}
	const files = await fileRows(c, a.id);
	return c.json({
		id: a.id,
		url: `/a/${a.id}`,
		files: files.length,
		size: files.reduce((n, f) => n + f.size, 0)
	});
});
artifactApi.get("/:id/files", async (c) => {
	const a = await ownedArtifact(c, c.req.param("id"));
	if (!a) return c.json({ error: "not found" }, 404);
	return c.json((await fileRows(c, a.id)).map(({ path, size, content_type, updated_at }) => ({
		path,
		size,
		content_type,
		updated_at
	})));
});
artifactApi.put("/:id/files/*", async (c) => {
	const a = await ownedArtifact(c, c.req.param("id"));
	if (!a) return c.json({ error: "not found" }, 404);
	const { raw, path } = filePathParam(c);
	if (path === null) return c.json({ error: `invalid path: ${raw}` }, 400);
	const bytes = new Uint8Array(await c.req.arrayBuffer());
	if (bytes.length > 15728640) return c.json({ error: `file exceeds 15 MB: ${path}` }, 413);
	if ((await fileRows(c, a.id)).filter((f) => f.path !== path).reduce((n, f) => n + f.size, 0) + bytes.length > 52428800) return c.json({ error: "artifact would exceed 50 MB" }, 413);
	const declared = c.req.header("content-type");
	const contentType = isKnownContentType(declared) ? declared : contentTypeFor(path);
	try {
		await writeFiles(c, a.id, [{
			path,
			bytes,
			contentType
		}]);
	} catch {
		return c.json({ error: "storage write failed" }, 502);
	}
	return c.json({
		path,
		size: bytes.length,
		content_type: contentType
	});
});
artifactApi.delete("/:id/files/*", async (c) => {
	const a = await ownedArtifact(c, c.req.param("id"));
	if (!a) return c.json({ error: "not found" }, 404);
	const { raw, path } = filePathParam(c);
	if (path === null) return c.json({ error: `invalid path: ${raw}` }, 400);
	if (path === "index.html") return c.json({ error: "index.html cannot be deleted; delete the artifact" }, 400);
	const row = await c.env.DB.prepare("SELECT r2_key FROM artifact_files WHERE artifact_id = ? AND path = ?").bind(a.id, path).first();
	if (!row) return c.json({ error: "not found" }, 404);
	await c.env.BUCKET.delete(String(row.r2_key));
	await c.env.DB.batch([c.env.DB.prepare("DELETE FROM artifact_files WHERE artifact_id = ? AND path = ?").bind(a.id, path), recomputeSize(c, a.id)]);
	return c.body(null, 204);
});
artifactApi.patch("/:id", async (c) => {
	const a = await ownedArtifact(c, c.req.param("id"));
	if (!a) return c.json({ error: "not found" }, 404);
	const body = await c.req.json().catch(() => null);
	if (!body || typeof body !== "object") return c.json({ error: "invalid body" }, 400);
	const vis = await resolveVisibility(c, body.visibility ?? a.visibility, body.password, body.shared_key_id, {
		password_hash: a.password_hash,
		shared_key_id: a.shared_key_id
	});
	if (!vis.ok) return vis.status === 404 ? c.json({ error: "not found" }, 404) : c.json({ error: vis.error }, 400);
	if (body.dir_id !== void 0 && body.dir_id !== null && typeof body.dir_id !== "string") return c.json({ error: "invalid dir_id" }, 400);
	let dirId = a.dir_id;
	if (body.dir_id && body.dir_id !== a.dir_id) {
		const target = await ownedDir(c, body.dir_id);
		if (!target) return c.json({ error: "not found" }, 404);
		dirId = target.id;
	}
	if (body.title !== void 0 && body.title !== null && (typeof body.title !== "string" || body.title.length > MAX_TITLE)) return c.json({ error: "invalid title" }, 400);
	const title = body.title ?? a.title;
	await c.env.DB.prepare("UPDATE artifacts SET title = ?, dir_id = ?, visibility = ?, password_hash = ?, shared_key_id = ? WHERE id = ?").bind(title, dirId, vis.visibility, vis.password_hash, vis.shared_key_id, a.id).run();
	return c.json({
		id: a.id,
		title,
		dir_id: dirId,
		visibility: vis.visibility
	});
});
artifactApi.delete("/:id", async (c) => {
	const a = await ownedArtifact(c, c.req.param("id"), true);
	if (!a) return c.json({ error: "not found" }, 404);
	const archiveId = c.req.query('archive_id');
	if (archiveId !== undefined && !isArchiveId(archiveId)) return c.json({ error: 'invalid archive_id' }, 400);
	if ((archiveId ?? null) !== a.archive_id) return c.json({ error: 'archive entry changed' }, 409);
	await deleteAllFiles(c.env, [a.id]);
	await c.env.DB.prepare("DELETE FROM artifacts WHERE id = ?").bind(a.id).run();
	return c.json({ ok: true });
});

export { artifactApi, dirApi };
