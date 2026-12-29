# openartifact

Host self-contained HTML artifacts (reports, mockups, dashboards) behind unguessable links, on your own Cloudflare account.

## Why

Coding agents are good at producing HTML: a report, a mockup, a dashboard. The built-in ways to share that output belong to one product, so the link depends on which agent and which model wrote the page.

openartifact keeps publishing separate from both:

- **Any harness.** Publishing is a plain HTTP API, driven with `curl` and two environment variables. It works the same from pi, omp, Codex, Claude Code, agy, a CI job, or your own shell. [`web/content/SKILL.md`](web/content/SKILL.md) is a single Markdown file that teaches an agent the API; load it as a skill where the harness supports skills, or hand it over as instructions where it does not.
- **Any model.** Nothing in the server or the skill is tied to a model vendor. Anthropic, OpenAI, Google, DeepSeek, GLM, or a local model can all publish, as long as the agent can run a shell command.
- **Your own account.** Artifacts live in your D1 database and R2 bucket, behind links you control, and stay there when you switch tools.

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
- Set each artifact to private (owner only), public (anyone with the link), or password-protected. A password can be a one-off or a named shared key reused across artifacts.
- Organise artifacts in nested dirs, and archive artifacts to take them offline without losing the link.
- Publish from scripts and agents with bearer tokens. The API is documented in [`web/content/SKILL.md`](web/content/SKILL.md), which is also an agent skill.
- Manage users from an admin page. There is no public signup.

Artifact HTML is treated as untrusted. Every stored file is served with a `sandbox` Content-Security-Policy and viewed in a sandboxed iframe, so a page cannot act with its viewer's session.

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
