import { normalizePath } from "./bundle.js";
import { Hono } from "hono";
import { getCookie, setCookie } from "hono/cookie";
import { cookieOptions, getAuthUser, rateLimited } from "./auth.js";
import { sign, unsign, verifyPassword } from "./crypto.js";
import { renderFrame } from "./frame.js";
import { SECURITY_HEADERS } from "./securityHeaders.js";

var THIRTY_DAYS = 2592e3;
/** Preview tokens are minted per page load; a stale tab just reloads to get a fresh one. */
var PREVIEW_TTL_MS = 18e5;
var ARTIFACT_SELECT = "SELECT a.id, a.dir_id, a.title, a.visibility, a.revision, d.user_id, COALESCE(a.password_hash, k.password_hash) AS effective_hash FROM artifacts a JOIN dirs d ON d.id = a.dir_id LEFT JOIN shared_keys k ON k.id = a.shared_key_id WHERE a.id = ? AND a.archived_at IS NULL";
function unlockCookiePayload(a) {
	return `${a.id}:${a.effective_hash}`;
}
/** @param {Ctx} c */
async function checkAccess(c, a) {
	if (a.visibility === "public") return "ok";
	const user = await getAuthUser(c);
	if (user && user.id === a.user_id) return "ok";
	if (a.visibility === "password") {
		const cookie = getCookie(c, `art_${a.id}`);
		if (cookie && await unsign(cookie, c.env.SECRET) === unlockCookiePayload(a)) return "ok";
		return "unlock";
	}
	return "notfound";
}
var publicRoutes = /** @type {Hono<AppEnv>} */ (new Hono());
/**
* `/a/:id` is the URL people share, so a browser landing on a dead link gets the SPA shell
* (its NotFound screen has a way home) with a real 404 status. Anything not asking for HTML
* (curl, bots, fetch) keeps the JSON body. Same response for private and missing: existence
* is never revealed.
* @param {Ctx} c
*/
async function notFound(c) {
	if (!c.req.header("accept")?.includes("text/html")) return c.json({ error: "not found" }, 404, { "cache-control": "no-store" });
	const shell = await c.env.ASSETS.fetch(new URL("/", c.req.url));
	return new Response(shell.body, {
		status: 404,
		headers: {
			...SECURITY_HEADERS,
			"content-type": "text/html; charset=utf-8",
			"cache-control": "no-store"
		}
	});
}
/**
* The share link. Both slash forms render the viewer with 200 and neither redirects: we used to
* 301 `/a/:id` to `/a/:id/`, and browsers cache 301s indefinitely, so redirecting back the other
* way would put anyone holding the old cached entry into an unbreakable loop.
* @param {Ctx} c
*/
async function frame(c) {
	const a = await c.env.DB.prepare(ARTIFACT_SELECT).bind(c.req.param("id")).first();
	if (!a) return notFound(c);
	const access = await checkAccess(c, a);
	if (access === "notfound") return notFound(c);
	if (access === "unlock") return c.redirect(`/unlock/${a.id}?next=${encodeURIComponent(c.req.path)}`);
	const token = await sign(`${a.id}:${Date.now() + PREVIEW_TTL_MS}`, c.env.SECRET);
	const html = renderFrame({
		title: a.title,
		revision: a.revision,
		artifactId: a.id,
		previewUrl: `/preview/${token}/`
	});
	return c.html(html, 200, { "cache-control": "no-store" });
}
publicRoutes.get("/a/:id", frame);
publicRoutes.get("/a/:id/", frame);
/**
* The raw document and its assets, with no frame — what `curl` and agents fetch. It lives on its
* own top-level prefix rather than under `/a/<id>/raw/` because a bundle may legitimately contain
* a folder called `raw`, and that path must keep serving the artifact's own file.
*/
publicRoutes.get("/raw/:id/*", async (c) => {
	const id = c.req.param("id");
	const rest = c.req.path.slice(`/raw/${id}/`.length);
	let path;
	if (rest === "") path = "index.html";
	else try {
		path = normalizePath(decodeURIComponent(rest));
	} catch {
		path = null;
	}
	if (path === null) return notFound(c);
	const a = await c.env.DB.prepare(ARTIFACT_SELECT).bind(id).first();
	if (!a) return notFound(c);
	const access = await checkAccess(c, a);
	if (access === "notfound") return notFound(c);
	if (access === "unlock") {
		const next = c.req.path + new URL(c.req.url).search;
		return c.redirect(`/unlock/${a.id}?next=${encodeURIComponent(next)}`);
	}
	return serveFile(c, id, path, a.visibility === "public");
});
publicRoutes.get("/a/:id/*", async (c) => {
	const id = c.req.param("id");
	const rest = c.req.path.slice(`/a/${id}/`.length);
	let path;
	if (rest === "") path = "index.html";
	else try {
		path = normalizePath(decodeURIComponent(rest));
	} catch {
		path = null;
	}
	if (path === null) return notFound(c);
	const a = await c.env.DB.prepare(ARTIFACT_SELECT).bind(id).first();
	if (!a) return notFound(c);
	const access = await checkAccess(c, a);
	if (access === "notfound") return notFound(c);
	if (access === "unlock") {
		const next = c.req.path + new URL(c.req.url).search;
		return c.redirect(`/unlock/${a.id}?next=${encodeURIComponent(next)}`);
	}
	return serveFile(c, id, path, a.visibility === "public");
});
/**
* The admin preview iframe is sandboxed without `allow-same-origin`, so it runs in an opaque
* origin and Chrome treats its sub-resource requests as cross-site: the SameSite=Lax session
* cookie is not sent, and a private artifact would render with every asset 404ing. Putting the
* capability in the URL PATH fixes that without weakening anything — relative asset requests
* inside the page inherit `/preview/<token>/` on their own, so no cookie is ever needed. The
* token is owner-minted, short-lived and unguessable, and grants exactly one artifact.
*/
publicRoutes.get("/preview/:token/*", async (c) => {
	const token = c.req.param("token");
	let value;
	try {
		value = await unsign(decodeURIComponent(token), c.env.SECRET);
	} catch {
		value = null;
	}
	if (value === null) return notFound(c);
	const sep = value.lastIndexOf(":");
	const id = value.slice(0, sep);
	const expiresAt = Number(value.slice(sep + 1));
	if (!id || !Number.isFinite(expiresAt) || Date.now() > expiresAt) return notFound(c);
	const rest = c.req.path.slice(`/preview/${token}/`.length);
	let path;
	if (rest === "") path = "index.html";
	else try {
		path = normalizePath(decodeURIComponent(rest));
	} catch {
		path = null;
	}
	if (path === null) return notFound(c);
	return serveFile(c, id, path, false);
});
/**
* Applied to every stored file. Artifacts are untrusted HTML served from the app's own origin, so
* without this a script in one — opened directly at /raw/, /a/<id>/<file> or /preview/ rather than
* inside the viewer's sandboxed iframe — would run as the signed-in viewer and could call /api/*.
* The CSP `sandbox` directive (deliberately without allow-same-origin) puts the document in an
* opaque origin however it is loaded: scripts still run, but hold no cookies and no API access.
* It mirrors the iframe's sandbox attribute in frame.ts; keep the two lists the same.
*/
var ARTIFACT_CSP = "sandbox allow-scripts allow-forms allow-popups";
/**
* Streams one stored file. `cacheable` is only ever true for a public artifact.
*
* Supports conditional requests (ETag / If-None-Match -> 304) and byte ranges (-> 206), which
* media elements need in order to seek; Safari will not play video at all without ranges.
* @param {Ctx} c
*/
async function serveFile(c, artifactId, path, cacheable) {
	const file = /** @type {Pick<FileRow, "r2_key" | "content_type"> | null} */ (await c.env.DB.prepare("SELECT f.r2_key, f.content_type FROM artifact_files f JOIN artifacts a ON a.id = f.artifact_id WHERE a.id = ? AND f.path = ? AND a.archived_at IS NULL").bind(artifactId, path).first());
	if (!file) return notFound(c);
	/** @type {Record<string, string>} */
	const headers = {
		"content-type": file.content_type,
		"x-content-type-options": "nosniff",
		"content-security-policy": ARTIFACT_CSP,
		"cache-control": cacheable ? "public, no-cache" : "private, no-cache",
		"accept-ranges": "bytes"
	};
	const ifNoneMatch = c.req.header("if-none-match");
	const rangeHeader = c.req.header("range");
	/** @type {{ offset: number, length: number } | null} */
	let range = null;
	if (ifNoneMatch || rangeHeader) {
		const head = await c.env.BUCKET.head(file.r2_key);
		if (!head) return notFound(c);
		headers.etag = head.httpEtag;
		if (ifNoneMatch && etagMatches(ifNoneMatch, head.httpEtag)) return c.body(null, 304, headers);
		const ifRange = c.req.header("if-range");
		if (rangeHeader && (!ifRange || ifRange === head.httpEtag)) {
			const parsed = parseRange(rangeHeader, head.size);
			if (parsed === "unsatisfiable") return c.body(null, 416, {
				...headers,
				"content-range": `bytes */${head.size}`
			});
			range = parsed;
		}
	}
	const obj = await c.env.BUCKET.get(file.r2_key, range ? { range } : void 0);
	if (!obj) return notFound(c);
	headers.etag = obj.httpEtag;
	if (range) {
		headers["content-range"] = `bytes ${range.offset}-${range.offset + range.length - 1}/${obj.size}`;
		headers["content-length"] = String(range.length);
		return c.body(obj.body, 206, headers);
	}
	headers["content-length"] = String(obj.size);
	return c.body(obj.body, 200, headers);
}
/**
* One byte range ("bytes=a-b", "bytes=a-", "bytes=-n") against a file of `size` bytes. Returns
* `{ offset, length }`, "unsatisfiable" (-> 416), or null for anything we do not serve as a range
* (multiple ranges, other units, malformed) — the caller then sends the whole file, as RFC 9110 allows.
*/
function parseRange(header, size) {
	const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
	if (!m || m[1] === "" && m[2] === "") return null;
	if (m[1] === "") {
		const suffix = Number(m[2]);
		if (suffix === 0 || size === 0) return "unsatisfiable";
		const length = Math.min(suffix, size);
		return {
			offset: size - length,
			length
		};
	}
	const start = Number(m[1]);
	const end = m[2] === "" ? size - 1 : Math.min(Number(m[2]), size - 1);
	if (start >= size) return "unsatisfiable";
	if (end < start) return null;
	return {
		offset: start,
		length: end - start + 1
	};
}
/** Weak comparison of an If-None-Match list against one ETag. */
function etagMatches(header, etag) {
	const bare = (t) => t.trim().replace(/^W\//, "");
	return header.trim() === "*" || header.split(",").some((t) => bare(t) === bare(etag));
}
/** What the unlock screen may show before a password: only that a locked artifact exists, and its title. */
publicRoutes.get("/api/public/artifacts/:id", async (c) => {
	const a = await c.env.DB.prepare(ARTIFACT_SELECT).bind(c.req.param("id")).first();
	if (!a || a.visibility !== "password") return c.json({ error: "not found" }, 404, { "cache-control": "no-store" });
	return c.json({
		id: a.id,
		title: a.title
	}, 200, { "cache-control": "no-store" });
});
publicRoutes.post("/api/unlock/:artifactId", async (c) => {
	if (await rateLimited(c, `unlock:${c.req.param("artifactId")}`)) return c.json({ error: "Too many attempts, try again in a minute" }, 429);
	const a = await c.env.DB.prepare(ARTIFACT_SELECT).bind(c.req.param("artifactId")).first();
	if (!a || a.visibility !== "password") return c.json({ error: "not found" }, 404);
	const body = await c.req.json().catch(() => null);
	const password = typeof body?.password === "string" ? body.password : "";
	if (!a.effective_hash || !await verifyPassword(password, a.effective_hash)) return c.json({ error: "Wrong password" }, 401);
	setCookie(c, `art_${a.id}`, await sign(unlockCookiePayload(a), c.env.SECRET), cookieOptions(c, THIRTY_DAYS));
	return c.body(null, 204);
});

export { PREVIEW_TTL_MS, publicRoutes };
