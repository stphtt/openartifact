# openartifact

Host self-contained HTML artifacts (reports, mockups, dashboards) behind unguessable links, on your own Cloudflare account.

## Why

Coding agents are good at producing HTML: a report, a mockup, a dashboard. The built-in ways to share that output belong to one product, so the link depends on which agent and which model wrote the page.

openartifact keeps publishing separate from both:

- **Any harness.** Publishing is a plain HTTP API, driven with `curl` and two environment variables. It works the same from pi, omp, Codex, Claude Code, agy, a CI job, or your own shell. [`web/content/SKILL.md`](web/content/SKILL.md) is a single Markdown file that teaches an agent the API; load it as a skill where the harness supports skills, or hand it over as instructions where it does not.
- **Any model.** Nothing in the server or the skill is tied to a model vendor. Anthropic, OpenAI, Google, DeepSeek, GLM, or a local model can all publish, as long as the agent can run a shell command.
- **Your own account.** Artifacts live in your D1 database and R2 bucket, behind links you control, and stay there when you switch tools.
- **Free to run at small scale.** Every Cloudflare product it uses (Workers, D1, R2, Static Assets, Rate Limiting) has a free tier, and R2 does not charge for egress. A personal or small-team deployment is meant to fit inside Cloudflare's free plan, with no server to pay for or keep running. Check the current [Workers](https://developers.cloudflare.com/workers/platform/pricing/), [D1](https://developers.cloudflare.com/d1/platform/pricing/) and [R2](https://developers.cloudflare.com/r2/pricing/) limits for your usage.

## Built on Cloudflare Workers

openartifact is built for Cloudflare Workers and nothing else. The whole service is one Worker: there is no server, container, or separate database to run.

| Part | Cloudflare product |
| --- | --- |
| API and artifact viewer | One Worker ([Hono](https://hono.dev)) |
| Users, sessions, dirs, artifact metadata | D1 |
| Artifact files | R2 |
| Web app (React SPA) | Workers Static Assets |
| Login and unlock throttling | Workers Rate Limiting |

Local development runs the same Worker in `workerd` through the Cloudflare Vite plugin, and the tests run inside the Workers runtime against local D1 and R2.

## What it does

- Publish a single HTML file, or a zip with `index.html` and its assets. Each artifact gets a stable link, `/a/<id>`, that survives content updates.
- Choose who can open each artifact: private, public, or password-protected (see [Access and security](#access-and-security)).
- Organise artifacts in nested dirs, and archive artifacts to take them offline without losing the link.
- Publish from scripts and agents with bearer tokens, using the bundled [agent skill](#agent-skill).
- Manage users from an admin page. There is no public signup.

## Access and security

Every artifact has its own visibility, set at upload and changeable later without changing the link:

| Visibility | Who can open the link |
| --- | --- |
| `private` (default) | Only the signed-in owner |
| `public` | Anyone with the link |
| `password` | Anyone with the link and the password |

A password is either a one-off for that artifact or a **shared key**: a named password you manage in Settings and attach to many artifacts. Rotating a shared key locks out everyone who had unlocked its artifacts, and deleting it makes them private.

What protects the rest:

- **Unguessable links.** Artifact ids are 16 random characters. A link that is missing, private, or owned by someone else answers the same `404`, so existence is not revealed.
- **Sandboxed content.** Artifact HTML is treated as untrusted. Every stored file is served with a `sandbox` Content-Security-Policy and viewed in a sandboxed iframe, so a page cannot act with its viewer's session.
- **Per-user ownership.** Users only reach their own dirs, artifacts, and shared keys. Admins manage users, and get no access to other users' content.
- **Hashed credentials.** Passwords (PBKDF2) and API tokens are stored hashed only. Tokens are shown once, when created.
- **Revocable sessions.** Sessions live server-side for 30 days. Logging out revokes the session, and a password change or reset signs the user out everywhere.
- **Throttling.** Login, unlock, and password change are limited to 10 attempts per minute per IP.
- **Limited tokens.** A bearer token can publish and manage content, but account and shared-key management need a signed-in browser session.

## Agent skill

[`web/content/SKILL.md`](web/content/SKILL.md) is a ready-made skill that teaches an agent the whole API: publishing, updating in place, dirs, visibility, and shared keys. It is the same file your deployment shows on its **For agents** page, where you can copy or download it.

To set an agent up:

1. Create a token in Settings (or have an admin create a bot token on the Users page).
2. Set two environment variables where the agent runs:

   ```sh
   export OPENARTIFACT_URL=https://artifacts.example.com
   export OPENARTIFACT_TOKEN=artk_...
   ```

3. Give the agent the skill. Where the harness supports skills, save the file as `openartifact/SKILL.md` in its skills folder (for Claude Code, `~/.claude/skills/openartifact/SKILL.md`). Elsewhere, paste it into the system prompt or an `AGENTS.md` section.

Then ask the agent to "publish this as an artifact". The skill refuses to run until both variables are set, so it never guesses a server or invents a token.

## Publish an artifact

```sh
(cd out && zip -qr ../artifact.zip .)   # index.html at the zip root

curl -sS -X POST "$OPENARTIFACT_URL/api/artifacts?visibility=public" \
  -H "Authorization: Bearer $OPENARTIFACT_TOKEN" \
  -H "Content-Type: application/zip" \
  -H "X-Title: Q3 revenue report" \
  --data-binary @artifact.zip
# → {"id":"BtJU...","url":"/a/BtJU.../","files":4,"size":183021}
```

Limits: 15 MB per file, 50 MB and 1000 files per artifact. For a password-protected upload, send the password in the `X-Password` header instead of the query string, because request URLs can appear in Cloudflare invocation logs.

## Local development

Use Node.js 24 and npm. On a fresh checkout, create a local signing secret and initialise the local database:

```sh
npm ci
(set -C; printf 'SECRET=%s\n' "$(openssl rand -hex 32)" > .dev.vars)
npx wrangler d1 migrations apply openartifact --local
npm run seed -- admin 'a long local password'
npm run dev
```

Open the URL printed by Vite and sign in with the seeded admin. The seed command creates the admin and its Home dir, and runs once per local database.

```sh
npm run check   # eslint + oxlint, tsc for src/ and web/, vitest
npm run build   # SPA to dist/client, Worker to dist/openartifact
```

Keep `.dev.vars` local. The Worker build may contain a copy of it, so check build archives for local secrets before sharing them.

## Deploy to Cloudflare

1. Create a D1 database and a private R2 bucket in your Cloudflare account.
2. In `wrangler.jsonc`, set the Worker name, the D1 database name and ID, and the R2 bucket name. The checked-in D1 ID is a placeholder for local development. Keep the binding names `DB`, `BUCKET`, `ASSETS`, and `AUTH_LIMITER`.
3. Apply the migrations, deploy, and set the signing secret to a freshly generated value:

```sh
npx wrangler d1 migrations apply DB --remote
npm run deploy
npx wrangler secret put SECRET
```

A fresh remote database has no users. The app has no public signup and `npm run seed` only targets local D1, so the first admin and its Home dir must be inserted into D1 directly before you can sign in.

## Repository layout

| Path | Contents |
| --- | --- |
| `src/` | The Worker: API, auth, artifact serving. Plain JavaScript, type-checked through JSDoc |
| `web/` | The web app: TypeScript, React 19, TanStack Router |
| `migrations/` | D1 schema |
| `test/` | Worker tests, run in the Workers runtime |
| `public/` | Static files copied into the build, including `_headers` |

[`AGENTS.md`](AGENTS.md) describes the code structure and the invariants to keep. [`CHANGELOG.md`](CHANGELOG.md) lists behaviour changes.

## License

[MIT](LICENSE). Third-party software and fonts retain their own licenses.
