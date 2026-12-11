import { Hono } from "hono";
import { artifactApi, dirApi } from "./api.js";
import { assetRoutes } from "./assets.js";
import { authRoutes, meApi, requireUser, tokenApi, userApi } from "./auth.js";
import { publicRoutes } from "./public.js";
import { sharedKeyApi } from "./sharedKeys.js";

var app = /** @type {Hono<AppEnv>} */ (new Hono());
app.get("/api/healthz", (c) => c.json({ ok: true }));
app.route("/", authRoutes);
app.route("/", publicRoutes);
app.route("/", assetRoutes);
app.use("/api/*", requireUser);
app.route("/api/me", meApi);
app.route("/api/users", userApi);
app.route("/api/tokens", tokenApi);
app.route("/api/dirs", dirApi);
app.route("/api/artifacts", artifactApi);
app.route("/api/shared-keys", sharedKeyApi);
app.notFound((c) => c.json({ error: "not found" }, 404));
/** Every unhandled failure answers in the API's own JSON shape; the detail goes to the log, not the client. */
app.onError((err, c) => {
	console.error(`${c.req.method} ${c.req.path}`, err);
	return c.json({ error: "internal error" }, 500);
});

export default app;
