// Bindings that `wrangler types` cannot see in wrangler.jsonc (secrets and optional vars).
declare namespace Cloudflare {
	interface Env {
		SECRET: string;
		/** Optional PBKDF2 work factor override; see src/crypto.js. */
		PBKDF2_ITERATIONS?: string;
	}
}

/** The signed-in caller, as resolved by `getAuthUser`. `is_admin` is D1's 0/1. */
type AuthUser = { id: number; username: string; is_admin: number };
/** Hono environment shared by every router in the app. */
type AppEnv = {
	Bindings: Cloudflare.Env & { AUTH_LIMITER?: RateLimit };
	Variables: { user: AuthUser; authKind: "session" | "token" };
};
/** Request context every handler and helper receives. */
type Ctx = import("hono").Context<AppEnv>;
type Middleware = import("hono").MiddlewareHandler<AppEnv>;

/** A row of `artifact_files`. */
type FileRow = { artifact_id: string; path: string; r2_key: string; size: number; content_type: string; updated_at: string };
/** One file about to be stored. */
type BundleEntry = { path: string; bytes: Uint8Array; contentType: string };
/** Outcome of reading an upload body: the files to store, or why it was refused. */
type ParsedBundle =
	| { ok: true; entries: BundleEntry[]; total: number }
	| { ok: false; status: 400 | 413; error: string };
