import { normalizePath } from "./bundle.js";
import { Hono } from "hono";
import { getCookie, setCookie } from "hono/cookie";
import { cookieOptions, getAuthUser, rateLimited } from "./auth.js";
import { sign, unsign, verifyPassword } from "./crypto.js";
import { renderFrame } from "./frame.js";

var THIRTY_DAYS = 2592e3;
/** Preview tokens are minted per page load; a stale tab just reloads to get a fresh one. */
var PREVIEW_TTL_MS = 18e5;
var ARTIFACT_SELECT = "SELECT a.id, a.dir_id, a.title, a.visibility, a.revision, d.user_id, COALESCE(a.password_hash, k.password_hash) AS effective_hash FROM artifacts a JOIN dirs d ON d.id = a.dir_id LEFT JOIN shared_keys k ON k.id = a.shared_key_id WHERE a.id = ?";
function unlockCookiePayload(a) {
	return `${a.id}:${a.effective_hash}`;
}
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
var publicRoutes = new Hono();
/**
* `/a/:id` is the URL people share, so a browser landing on a dead link gets the SPA shell
* (its NotFound screen has a way home) with a real 404 status. Anything not asking for HTML
* (curl, bots, fetch) keeps the JSON body. Same response for private and missing: existence
* is never revealed.
*/
async function notFound(c) {
	if (!c.req.header("accept")?.includes("text/html")) return c.json({ error: "not found" }, 404);
	const shell = await c.env.ASSETS.fetch(new URL("/", c.req.url));
	return new Response(shell.body, {
		status: 404,
		headers: {
			"content-type": "text/html; charset=utf-8",
			"cache-control": "no-store"
		}
	});
}
/**
* The share link. Both slash forms render the viewer with 200 and neither redirects: we used to
* 301 `/a/:id` to `/a/:id/`, and browsers cache 301s indefinitely, so redirecting back the other
* way would put anyone holding the old cached entry into an unbreakable loop.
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
/** Streams one stored file. `cacheable` is only ever true for a public artifact. */
async function serveFile(c, artifactId, path, cacheable) {
	const file = await c.env.DB.prepare("SELECT r2_key, content_type FROM artifact_files WHERE artifact_id = ? AND path = ?").bind(artifactId, path).first();
	if (!file) return notFound(c);
	const obj = await c.env.BUCKET.get(file.r2_key);
	if (!obj) return notFound(c);
	return c.body(obj.body, 200, {
		"content-type": file.content_type,
		"x-content-type-options": "nosniff",
		"content-security-policy": ARTIFACT_CSP,
		"cache-control": cacheable ? "public, max-age=60" : "no-store"
	});
}
/** What the unlock screen may show before a password: only that a locked artifact exists, and its title. */
publicRoutes.get("/api/public/artifacts/:id", async (c) => {
	const a = await c.env.DB.prepare(ARTIFACT_SELECT).bind(c.req.param("id")).first();
	if (!a || a.visibility !== "password") return c.json({ error: "not found" }, 404);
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
