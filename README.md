# openartifact

Self-hosted host for self-contained HTML artifacts behind unguessable links.
Cloudflare Worker (Hono) + D1 + R2 + static assets.

The Worker in `src/` serves artifact bundles and the API. The React frontend in `web/` provides the artifact library, sharing controls, and account settings. A share link can be public, password-protected, or private to the owner.

## Local development

Use Node.js 24 and npm. On a fresh checkout, create a local signing secret and initialize the local database:

```sh
npm ci
(set -C; printf 'SECRET=%s\n' "$(openssl rand -hex 32)" > .dev.vars)
npx wrangler d1 migrations apply openartifact --local
npm run seed -- admin 'a long local password'
npm run dev
```

Open the URL printed by Vite and sign in with the seeded admin. Keep `.dev.vars` local. The seed command creates the admin and its Home dir and runs once per local database.

`npm run build` writes the SPA to `dist/client`, which the Worker serves as static assets, and the Worker to `dist/openartifact`. The Worker build may contain a copy of `.dev.vars`. Check build archives for local secrets before sharing them.

## License

The openartifact source is available under the [MIT License](LICENSE). Third-party software and fonts retain their own licenses.

## Changes made after recovery (2026-12-11)

- Stored files are served with `Content-Security-Policy: sandbox …`, so artifact HTML can no longer run with the viewer's session.
- Dir stats/delete work past 100 artifacts (D1's 100-parameter limit).
- Replacing an artifact with a zip writes the new files before removing old ones.
- Zip uploads are size- and count-limited before decompression (15 MB/file, 50 MB total, 1000 files).
- Sessions are stored server-side (`sessions` table, migration `0008`): they expire after 30 days, logout revokes the session, and a password change or reset signs the user out everywhere. Cookies are `Secure` over HTTPS.
- `AUTH_LIMITER` rate limit (10/min per IP) on login, unlock and password change.
- Input validation (wrong-typed ids and names are a 400, not a 500), JSON 500s, `X-Password` upload header.
- Stored files answer `Range` (206) and `If-None-Match` (304) requests, so media can seek. Private files are now `private, no-cache` instead of `no-store` so the browser can revalidate them.
- Empty files in a zip are kept.
- Usernames are unique regardless of case (migration `0009`).
- Ids are drawn without modulo bias. The PBKDF2 work factor can be raised with a `PBKDF2_ITERATIONS` var (default stays 100,000); a login re-hashes passwords stored with fewer iterations.
- The 404 page for a dead or private share link carries the same security headers as every other page (`src/securityHeaders.js`).
- Missing files under `/assets/*` answer `404` instead of the app shell with a one-year cache.
- New endpoints: `POST /api/me/password`, `GET|POST /api/me/tokens`, `DELETE /api/me/tokens/:id`, `PATCH|DELETE /api/users/:id`.
- Artifact owners can archive from an artifact menu and restore from **Archive**. Archived artifacts are offline and hidden from active folder and Recent lists. Restore returns the same link, files, and sharing settings to the original folder, or to Home if that folder was deleted. Previously cached public files can remain available for up to a minute. New public file responses require revalidation.

### Archive API

Migration `0010` adds archive metadata to existing artifacts. Owner sessions and bearer tokens can use:

| Endpoint | Behavior |
| --- | --- |
| `GET /api/artifacts/archived` | List archive entries with their `archive_id` and restore destination. |
| `POST /api/artifacts/:id/archive` | Take an active artifact offline. Return `id`, `archive_id`, and `archived_at`. |
| `POST /api/artifacts/:id/restore` | Send the current `archive_id` in JSON. Optionally include the displayed `restore_dir_id` to detect a destination change. Return `id` and the actual `dir_id`. |
| `DELETE /api/artifacts/:id?archive_id=…` | Permanently delete the matching archived entry. |

Conflicting library writes and stale archive confirmations return 409. A D1 claim serializes library writes that can race with R2 deletion. If a Worker is terminated without running cleanup, inspect the affected operation and clear its row in `artifact_mutation_claims` only after verifying that the operation has stopped.

## Frontend rebuild (2026-12-11)

The SPA was rebuilt from source in `web/` as TypeScript with Astryx components; the Worker API is unchanged.
Same URLs, same localStorage keys, same copy except where listed here.

New screens and actions: change password (Settings), your own API tokens (Settings),
and admin password reset, role change and delete on the Users page.

Behaviour changes from the old app:

- Replace says "Content replaced — same link" instead of always "HTML replaced".
- The dropzone checks 15 MB for a single HTML file and 50 MB for a zip, matching the server.
- The share snippet shows `/a/<id>` without the trailing slash, as the server returns it.
- A 401 from any authenticated call sends you to `/login?next=<current>`; only a 401 from `/api/me` means signed out, other failures show an error with Retry.
- `?next=` to `/a/`, `/raw/` or `/preview/` paths is followed with a full page load instead of landing on the 404 screen.
- The sharing dialog refreshes in place instead of dropping to a spinner.
- Delete-artifact stays open and shows the failure in the dialog instead of closing and toasting.
- Retry on an error screen shows the loading state.
- A failed refresh after a change (the dir list or the page's own data) is one error toast; the page keeps its data and the
  preview stays mounted. Only a failed first load of a page shows the error view.
- The artifact breadcrumb shows the full ancestor chain, collapsing on mobile like the dir page.
- Change password with an expired session sends you to sign in instead of saying "Wrong password".
- The Users page has no "Reset password" on your own row (it would sign you out with no new session); use Change password in Settings.
- Control characters and line breaks in a dir name become spaces in the publish snippet, so a name can't add a line to the script.
- A route chunk that fails to load (an open tab after a deploy) reloads the page once; a second failure within a minute shows the error.
- The preview never reloads itself; after 30 minutes the header offers "Reload preview".
- Shared-key names are trimmed in Sharing as well as Settings.
- "Also protects 0 other artifacts" is hidden when there are none.
- Replace still accepts `.htm` as well as `.html`.
- A root error boundary with a reload action replaces a blank screen on render errors.
- Page titles read `<screen or item name> · openartifact`.
- The unused lazy chunk and three unused API methods were not carried over.

First-load JavaScript, gzipped, as transferred (headless Chrome against `wrangler dev` on the built output): old bundle
247 KB (every screen); new `/login` 303 KB, `/unlock/<id>` 302 KB, `/admin` 505 KB. `/login` and `/unlock` load no admin code.
The 257 KB entry chunk is React DOM, TanStack Router and the Astryx runtime (layer, gesture, theme, toast) that every
screen needs; `/login` is about 56 KB above the old all-in-one bundle, and `/admin` pulls the shell, menus and tables on top.

`/assets/*` runs through the Worker (`src/assets.js`): a hit gets the one-year immutable cache, a miss is a real
`404` with `no-store`, so a tab left open across a deploy can never cache the app shell under an old chunk name.

## Checks

```sh
npm run check   # eslint + oxlint + tsc (src/ and web/) + vitest (Workers runtime for src/, jsdom for web/)
```

## Self-hosting on Cloudflare

Create a D1 database and a private R2 bucket in your own Cloudflare account. In `wrangler.jsonc`, set the Worker name and replace the D1 database name and ID and the R2 bucket name with your own values. Keep the binding names `DB`, `BUCKET`, `ASSETS`, and `AUTH_LIMITER`. The placeholder D1 ID is for local development. Replace it before deploying.

From a clean checkout, apply the D1 migrations before deploying. Set `SECRET` to a separately generated production value in Cloudflare Workers secrets. Wrangler resolves `DB` to the database configured for that binding.

```sh
npx wrangler d1 migrations apply DB --remote
npm run deploy
npx wrangler secret put SECRET
```

A fresh remote database still needs its first admin and matching Home dir. The app has no public signup, and `npm run seed` only targets local D1. Production bootstrap requires provisioning those rows in D1 before inviting users.

Use the `X-Password` header when uploading password-protected artifacts through the API. Request URLs can appear in Cloudflare invocation logs.
