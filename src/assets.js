import { Hono } from "hono";

/** Built files under /assets/ carry a content hash in their name, so a hit never changes. */
var IMMUTABLE = "public, max-age=31536000, immutable";

/**
* `/assets/*` runs through the Worker (see `run_worker_first` in wrangler.jsonc) so a missing file
* is a real 404. Left to the static-asset layer, the single-page-application fallback would answer
* it with index.html, status 200 and the one-year immutable cache meant for real files: after a
* deploy, a tab still on the old build asks for chunk names that no longer exist and the browser
* would keep that HTML under the old name for a year.
*/
var assetRoutes = /** @type {Hono<AppEnv>} */ (new Hono());
assetRoutes.get("/assets/*", async (c) => {
	const res = await c.env.ASSETS.fetch(c.req.raw);
	if (res.status === 404 || (res.status === 200 && res.headers.get("content-type")?.startsWith("text/html"))) {
		return c.text("not found", 404, { "cache-control": "no-store" });
	}
	const out = new Response(res.body, res);
	if (res.status === 200 || res.status === 304) out.headers.set("cache-control", IMMUTABLE);
	out.headers.set("x-content-type-options", "nosniff");
	return out;
});

export { assetRoutes };
