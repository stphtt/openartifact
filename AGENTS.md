# AGENTS.md

Guidance for coding agents working in this repository.

## What this is

openartifact hosts self-contained HTML artifacts (an `index.html` plus assets) behind unguessable
links. It is a single Cloudflare Worker (Hono) with D1 for metadata, R2 for file bytes, and a
prebuilt React SPA served as static assets.

**This tree was reconstructed from the live deployment** (see `README.md`). Consequences:

- `src/*.js` is compiled output split back into modules: plain JavaScript (type-checked through
  JSDoc and `src/env.d.ts`, not TypeScript), `var` declarations, bundler leftovers such as `THIRTY_DAYS$1` and `/* @__PURE__ */`. Comments mention
  `.ts` files and `web/index.css`; those no longer exist.
- `public/` is **minified build output**. The frontend source is gone. Do not hand-edit
  `public/assets/*`; a UI change means rebuilding the frontend from scratch.
- `.recovered/` is the untouched deployed bundle and the split script (which writes to
  `.recovered/split-out/`, never to `src/`). Reference only; never edit the bundle.
- `migrations/0001_init.sql` is a consolidated dump; numbering jumps to `0008` on purpose.

## Commands

```sh
npm install
npx wrangler d1 migrations apply openartifact --local   # local D1
npm run dev                                             # wrangler dev; needs SECRET in .dev.vars
npm run check                                           # lint + type check + tests; run before committing
npx wrangler deploy --dry-run --outdir <tmp dir>        # build check, no deploy
```

`npm test` runs Vitest inside the Workers runtime against local D1/R2 (`test/`, helpers in
`test/helpers.js`). `npm run typecheck` checks `src/` only. Add a test with any change to access
checks, sessions, upload parsing or path handling: those rules were once protected only by comments.

A fresh local database has no users and no API creates the first one. Seed an admin and its Home
dir with `wrangler d1 execute openartifact --local` (password hash format is in `src/crypto.js`).

**Never run `npm run deploy` or `wrangler ... --remote` without the user asking for it.** They hit
the live Worker and production D1. When a deploy is requested, apply migrations before deploying.

## Layout

| File | Role |
| --- | --- |
| `src/index.js` | App assembly. Route order matters: public and auth routes mount before `requireUser` guards `/api/*` |
| `src/auth.js` | Sessions, bot tokens, rate limiting, `/api/login`, `/api/me/*`, admin `/api/users`, `/api/tokens` |
| `src/api.js` | `/api/dirs` and `/api/artifacts`: upload, replace, per-file writes, visibility, moves |
| `src/public.js` | Unauthenticated surface: `/a/:id` viewer, `/raw/:id/*`, `/preview/:token/*`, unlock |
| `src/frame.js` | Server-rendered viewer page that iframes the artifact |
| `src/bundle.js` | Zip parsing and limits, path normalisation, content types, R2 key scheme |
| `src/sharedKeys.js` | Shared-key API |
| `src/dirs.js` | Recursive dir helpers (depth, ancestors, descendants, guarded move) |
| `src/storage.js` | Chunked D1/R2 deletes |
| `src/crypto.js`, `ids.js`, `validate.js` | PBKDF2, HMAC signing, ids, input checks |
| `src/env.d.ts` | Shared types: `Ctx`, `AppEnv`, row shapes, bindings `wrangler types` cannot see |

Bindings: `DB` (D1), `BUCKET` (R2), `ASSETS`, `AUTH_LIMITER` (rate limit), secret `SECRET`.

## Invariants to keep

Security:

- Artifact HTML is untrusted and served from the app's own origin. Every stored file must go out
  through `serveFile` with the `sandbox` CSP, and the viewer iframe must keep a matching `sandbox`
  attribute. Neither may gain `allow-same-origin`.
- Ownership is checked through `ownedDir`, `ownedArtifact` and `ownedSharedKey`. Being an admin
  grants user management only, never access to another user's content.
- Missing and forbidden resources both answer `404 {"error":"not found"}`. Do not reveal existence.
- Two auth kinds: `session` (cookie) and `token` (`Bearer artk_…`). Account and shared-key
  management are session-only; gate on `authKind === "session"` so unknown kinds fail closed.
- Sessions are rows in `sessions` (only the id's SHA-256 is stored). Logout deletes the row; any
  password change or reset must delete all of that user's rows.
- Usernames are unique and looked up case-insensitively (`COLLATE NOCASE`).
- Passwords and tokens are stored hashed only. Never log or return a hash.

Data:

- D1 allows 100 bound parameters per query; use `chunks()` for `IN (...)` lists.
- Dir depth is capped at 5 and every recursive CTE carries a depth counter. Keep the cap in new CTEs.
- Deletes remove R2 objects before D1 rows. Replacements write new content before removing old.
- Content changes go through `writeFiles` / `recomputeSize` so `size`, `revision` and
  `content_updated_at` stay consistent.
- Upload limits (15 MB per file, 50 MB per artifact, 1000 files) are enforced before inflation.

API:

- Errors are JSON `{ "error": "..." }` with a real status code. Unhandled errors become a generic 500.
- Validate request bodies before using them; unvalidated values bound into D1 throw and surface as 500.
- The `openartifact` agent skill and the SPA both consume this API. Treat existing routes, query
  parameters and response shapes as a public contract.

## Conventions

- ES modules, tabs, single quotes, 140 columns (`.prettierrc`, `.editorconfig`). Existing files
  predate the formatter config; do not reformat them wholesale in an unrelated change.
- New migrations: next number after `0009`, additive, safe to apply before the code that needs them.
- Record behaviour changes that diverge from the deployed Worker in the README's change list.

<!-- ASTRYX:START -->
Astryx v0.7.22 · 178 components
CLI: run every command as `npx astryx <cmd>` (shown below as `astryx ...`).

SETUP (once, in app entry e.g. main.tsx) — without these, components render unstyled:
  import "@astryxdesign/core/reset.css";
  import "@astryxdesign/core/astryx.css";

WORKFLOW — start every page from a template, never from scratch:
1. `astryx build "<idea>"` — names the template to scaffold from and the parts it lacks.
2. `astryx template <name> <path>` — scaffold it; keep its frame, gap and padding; replace the content.
3. `astryx component <Name>` to read props before using one; `astryx template <Block>` prints a block example to read for a part it lacks. Astryx names differ from other libraries: buttons, badges, tokens and tabs take their text in `label` (Text, Heading and Link take children), booleans start with `is` or `has` (`isOpen`, `isDisabled`), and every input takes `value` and `onChange`.
Changing an existing page? Keep it: skip step 2 and add components inside its sections; read a block example when it helps.
Before you deliver a build, run `astryx doctor --built <dir>`; don't deliver it if it fails.
When asked to share a page as one file, run `astryx experimental export <page.tsx>`: the file opens anywhere and its controls work; `--reverse` gets the source back.

RULES:
- No <div> — components handle all layout and spacing.
- Read `astryx docs layout` before changing a template's frame.
- Dense data = rows (Table, List/Item), not Card-wrapped lists. Badge = counts only.
- Style with component props first, then tokens (var(--color-*|--spacing-*|--radius-*)). No raw hex/px. No StyleX/Tailwind compiler here — don't use xstyle/utility classes directly. Some templates use StyleX and need a compiler plugin; see `astryx docs styling-overview`.
- Palettes and custom colors go through the theme, never :root overrides; so does a denser or roomier app, never gap and padding changes page by page. A change to one kind of part (the sidebar, its selected item, the gaps in a form) is a theme change too, not props on one page. Run `astryx theme add <slug>` to import; in code, extend an imported theme to customize it; `theme eject <slug>` only forks source. See `astryx docs theme`.
- SELF-CHECK: re-read the file; replace any raw <div>/<span>, imported .css/@apply, or hardcoded #hex/px with the component or a token.

`astryx help` lists every command. Key ones beyond the workflow:
  search "<query>"   find any component / hook / doc / template
  discover <words>   integrations you could add
  docs <topic>       getting-started, principles, tokens, theme … (`astryx docs` lists all)
  docs cli           commands and API reference
  docs authoring     build an integration package, and every field it holds
  upgrade --from <old version> --apply   run after a dependency bump
To remove this block, run `astryx init --remove-agents`, which removes it from the agent files at the project root and in the folder you run it in; from any other file it leaves, delete everything from ASTRYX:START to ASTRYX:END.
<!-- ASTRYX:END -->
