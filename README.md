# openartifact (recovered)

Self-hosted host for self-contained HTML artifacts behind unguessable links.
Cloudflare Worker (Hono) + D1 + R2 + static assets.

This tree was **reconstructed on 2026-12-11 from the live deployment**
(`artifacts.example.com`, version `archived`), because the original
source was lost. It is not the original repository.

| Path | What it is | Fidelity |
| --- | --- | --- |
| `src/*.js` | Worker code, split out of the deployed bundle by module | Original logic, but compiled JS: TypeScript types and comments are gone. `bundle.js` and `dirs.js` are guessed file names; imports/exports were regenerated |
| `public/` | Frontend, downloaded from the live site | **Built output only** (minified React bundle). The frontend source is not recoverable |
| `migrations/0001_init.sql` | Final D1 schema dumped from production | Consolidated; the 7 original migration files are lost |
| `wrangler.jsonc` | Rebuilt from the Worker's live settings | `run_worker_first` routes inferred from behaviour |
| `.recovered/` | The untouched deployed bundle + the split script | Reference |

## Run

```sh
npm install
npx wrangler d1 migrations apply openartifact --local
npm run dev        # needs SECRET in .dev.vars
```

`npm run deploy` would replace the live Worker with this reconstruction.

## Changes made after recovery (2026-12-11)

The code in `src/` is no longer identical to the deployed Worker
(`.recovered/deployed-worker-bundle.js` is the untouched original). Fixes from a code review:

- Stored files are served with `Content-Security-Policy: sandbox …`, so artifact HTML can no longer run with the viewer's session.
- Folder stats/delete work past 100 artifacts (D1's 100-parameter limit).
- Replacing an artifact with a zip writes the new files before removing old ones.
- Zip uploads are size- and count-limited before decompression (15 MB/file, 50 MB total, 1000 files).
- Sessions are stored server-side (`sessions` table, migration `0008`): they expire after 30 days, logout revokes the session, and a password change or reset signs the user out everywhere. Cookies are `Secure` over HTTPS.
- `AUTH_LIMITER` rate limit (10/min per IP) on login, unlock and password change.
- Input validation (wrong-typed ids and names are a 400, not a 500), JSON 500s, `X-Password` upload header.
- Stored files answer `Range` (206) and `If-None-Match` (304) requests, so media can seek. Private files are now `private, no-cache` instead of `no-store` so the browser can revalidate them.
- Empty files in a zip are kept.
- Usernames are unique regardless of case (migration `0009`).
- Ids are drawn without modulo bias. The PBKDF2 work factor can be raised with a `PBKDF2_ITERATIONS` var (default stays 100,000); a login re-hashes passwords stored with fewer iterations.
- New endpoints: `POST /api/me/password`, `GET|POST /api/me/tokens`, `DELETE /api/me/tokens/:id`, `PATCH|DELETE /api/users/:id`.

## Checks

```sh
npm run check   # eslint + tsc (JSDoc-typed JS) + vitest in the Workers runtime
```

Deploy order matters — the new code needs the new column:

```sh
npx wrangler d1 migrations apply openartifact --remote   # applies 0008 and 0009
npm run deploy
```

Deploying signs every user out once (sessions moved to the database).
