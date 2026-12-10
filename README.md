# openartifact (recovered)

Self-hosted host for self-contained HTML artifacts behind unguessable links.
Cloudflare Worker (Hono) + D1 + R2 + static assets.

This tree was **reconstructed on 2026-12-11 from the live deployment**
(`artifacts.example.com`, version `archived`), because the original
source was lost. It is not the original repository.

| Path | What it is | Fidelity |
| --- | --- | --- |
| `src/*.js` | Worker code, split out of the deployed bundle by module | Original logic, but compiled JS: TypeScript types and comments are gone. `bundle.js` is a guessed file name; imports/exports were regenerated |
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
- Sessions expire server-side after 30 days and are revoked by a password change (`users.session_version`, migration `0008`). Cookies are `Secure` over HTTPS.
- `AUTH_LIMITER` rate limit (10/min per IP) on login, unlock and password change.
- Input validation, JSON 500s, `X-Password` upload header.
- New endpoints: `POST /api/me/password`, `GET|POST /api/me/tokens`, `DELETE /api/me/tokens/:id`, `PATCH|DELETE /api/users/:id`.

Deploy order matters — the new code needs the new column:

```sh
npx wrangler d1 migrations apply openartifact --remote   # applies 0008 only
npm run deploy
```

Deploying signs every user out once (the session cookie format changed).
