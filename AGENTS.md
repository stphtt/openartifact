# AGENTS.md

Guidance for coding agents working in this repository.

## What this is

openartifact hosts self-contained HTML artifacts (an `index.html` plus assets) behind unguessable
links. It is a single Cloudflare Worker (Hono) with D1 for metadata, R2 for file bytes, and a
React SPA served as static assets from `dist/client`.

The Worker (`src/`) was **reconstructed from the live deployment** (see `README.md`); the SPA (`web/`) was
rebuilt from scratch as TypeScript. Consequences:

- `src/*.js` is compiled output split back into modules: plain JavaScript (type-checked through
  JSDoc and `src/env.d.ts`, not TypeScript), `var` declarations, bundler leftovers such as `THIRTY_DAYS$1` and `/* @__PURE__ */`. Comments mention
  `.ts` files and `web/index.css`; those no longer exist. (This applies to the Worker's comments only;
  `web/` is real TypeScript source.)
- `public/` holds only static files copied verbatim into the build (`_headers`, `favicon.svg`, `logo.svg`).
  The frontend source is `web/`; `dist/` is build output and is not committed.
- `.recovered/` is the untouched deployed bundle and the split script (which writes to
  `.recovered/split-out/`, never to `src/`). `.recovered/frontend/` is the old minified SPA bundle,
  kept for reference only: read it to see what the old UI did, never copy from it, never edit it.
- `migrations/0001_init.sql` is a consolidated dump; numbering jumps to `0008` on purpose.

## Commands

```sh
npm install
npx wrangler d1 migrations apply openartifact --local   # local D1
npm run seed -- <username> <password>                   # local admin + Home dir (local D1 only)
npm run dev                                             # Vite + Worker with hot reload; needs SECRET in .dev.vars
npm run build                                           # vite build -> dist/client (SPA) and dist/openartifact (Worker)
npm run lint                                            # eslint (JS) + oxlint --deny-warnings (web/)
npm run typecheck                                       # wrangler types, tsc for src/, tsc -p web/tsconfig.json
npm test                                                # builds, then Vitest: Workers runtime for src/, jsdom for web/
npm run check                                           # lint + typecheck + test; run before committing
npx wrangler deploy --dry-run --outdir <tmp dir>        # build check, no deploy (run npm run build first)
```

`npm test` runs `test/` inside the Workers runtime against local D1/R2 (helpers in `test/helpers.js`)
and the `web/` unit tests (`*.test.ts` next to the code) under `vitest.web.config.ts`. Add a test with
any change to access checks, sessions, upload parsing or path handling: those rules were once
protected only by comments. TypeScript 7 checks both `src/` (JSDoc-typed JS) and `web/`.

A fresh local database has no users and no API creates the first one: use `npm run seed` (it hashes
with `src/crypto.js` and always passes `--local`).

**Never run `npm run deploy` or `wrangler ... --remote` without the user asking for it.** They hit
the live Worker and production D1. When a deploy is requested, apply migrations before deploying.

## Layout

Worker (`src/`):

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
| `src/assets.js` | `/assets/*` through the Worker: hits get the immutable cache, misses a real 404 (not the SPA shell) |
| `src/securityHeaders.js` | Headers for responses the Worker builds; must match the `/*` rule in `public/_headers` |
| `src/crypto.js`, `ids.js`, `validate.js` | PBKDF2, HMAC signing, ids, input checks |
| `src/env.d.ts` | Shared types: `Ctx`, `AppEnv`, row shapes, bindings `wrangler types` cannot see |

Frontend (`web/`, TypeScript, React 19, Astryx, TanStack Router file routes; `index.html` is at the repo root):

| Folder | Role |
| --- | --- |
| `web/routes` | Thin TanStack file routes: validate params and render a page, nothing else |
| `web/pages` | One component per screen (Login, DirPage, ArtifactPage, RecentPage, Users, Settings, Agent, ...) |
| `web/dirs`, `web/artifacts`, `web/users`, `web/account`, `web/sharedKeys` | Feature folders: the dialogs, tables, menus and hooks one feature owns |
| `web/ui` | Shared presentational pieces: shell, dialogs, error and loading states, logo, links |
| `web/hooks` | Shared React hooks (async loading, dirs, theme, mobile, page title, toast) |
| `web/lib` | Pure, unit-tested logic; no React |
| `web/api` | The only code that talks to the Worker: paths, verbs, error handling, 401 redirect |
| `web/content` | `SKILL.md`, byte-identical to the published `openartifact` skill (a test pins its SHA-256; update the hash with the file) |
| `web/routeTree.gen.ts`, `web/astryx-themes.ts` | Generated and committed; do not hand-edit (`vite` regenerates the first, `astryx theme` the second) |

Structure rules for `web/`:

1. A route file renders its page and nothing else.
2. A page contains no `fetch`; only `web/api` knows paths and verbs.
3. `web/lib` imports nothing from React.
4. Layout comes from Astryx components: no raw `<div>`/`<span>` layout, no CSS files beyond Astryx's
   imports, no hex colours or pixel literals where a token exists. Custom styling uses `style` or
   `className` with `var(--color-*)`, `var(--spacing-*)`, `var(--radius-*)`. No StyleX authoring, no Tailwind.

Also: links to `/a/*`, `/raw/*`, `/preview/*` and `/api/*` are full page loads, never client-side
navigation. The preview iframe keeps `sandbox="allow-scripts allow-forms allow-popups"` and never gets
`allow-same-origin`. The localStorage keys `openartifact.theme` and `openartifact.tree-toggled` keep their
formats. Run `npx astryx component <Name>` before using a component.

Bindings: `DB` (D1), `BUCKET` (R2), `ASSETS`, `AUTH_LIMITER` (rate limit), secret `SECRET`.

## Invariants to keep

Security:

- Artifact HTML is untrusted and served from the app's own origin. Every stored file must go out
  through `serveFile` with the `sandbox` CSP, and the viewer iframe must keep a matching `sandbox`
  attribute. Neither may gain `allow-same-origin`.
- `public/_headers` only reaches files served straight from the asset layer. Any HTML the Worker
  builds itself (such as the 404 shell) must add `SECURITY_HEADERS` from `src/securityHeaders.js`.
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
