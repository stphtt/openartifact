---
name: openartifact
description: Publish HTML artifacts (a page plus its assets) to an openartifact server and get shareable links. Use when asked to publish, share, host, or update an HTML artifact, report, mockup, or dashboard.
---

# openartifact

openartifact hosts HTML artifacts behind unguessable links. An **artifact** is a folder: an
`index.html` plus any assets it references by relative path (images, CSS, JS, fonts). Artifacts
live in **dirs**. Every user has a root dir named **Home** that always exists and cannot be
deleted, renamed or moved; every other dir nests beneath it, up to 4 levels down — so you can publish
immediately, with no dir to create or look up. Visibility is per artifact: `private` (owner only,
the default), `public` (anyone with the link), or `password` (anyone with the link and the
password). A password artifact's password is either its own one-off or a **shared key** — a named
password the user manages in Settings and reuses across many artifacts (see "Shared keys").
Dirs are only grouping — they have no visibility and no public page. Every artifact has a
stable URL `$OPENARTIFACT_URL/a/<id>` that survives updates. Opening that in a browser shows the
artifact inside a framed viewer with a sticky header (logo, title, revision). To fetch the
artifact's own HTML instead of the viewer, use `$OPENARTIFACT_URL/raw/<id>/`; its assets are at
`$OPENARTIFACT_URL/raw/<id>/<path>` (and remain available at `$OPENARTIFACT_URL/a/<id>/<path>`
too). Each content change bumps the artifact's `revision`, shown as `v<n>`.

## Requirements

Two environment variables must already be set on the machine you run on. Check them before
anything else. If either is missing, stop and ask the user to set it — do not guess a server URL
and do not invent a token.

- `OPENARTIFACT_URL` — the server origin, no trailing slash (e.g. `https://artifacts.example.com`)
- `OPENARTIFACT_TOKEN` — a bot token. It starts with `artk_` and is shown once when an
  administrator creates it on the Users page. Never paste it into a file you might share.

```bash
: "${OPENARTIFACT_URL:?OPENARTIFACT_URL is not set — ask the user for the server URL}"
: "${OPENARTIFACT_TOKEN:?OPENARTIFACT_TOKEN is not set — ask the user for a bot token}"
```

Every request below sends `Authorization: Bearer $OPENARTIFACT_TOKEN`. Check it works:

```bash
curl -sS "$OPENARTIFACT_URL/api/me" -H "Authorization: Bearer $OPENARTIFACT_TOKEN"
# → {"id":2,"username":"ci-bot","is_admin":false}
```

## Publish an artifact

Zero-config path: `POST $OPENARTIFACT_URL/api/artifacts` lands the artifact in your Home. No dir
lookup, no round trip. Build a folder with `index.html` at its root and any assets beside it, zip
the folder's **contents** (not the folder itself), and POST the zip. Relative references like
`<img src="img/chart.png">` work as-is.

```bash
# Zip the CONTENTS of the output folder; index.html must be at the zip root
(cd out && zip -qr ../artifact.zip .)

# Publish into Home. X-Title (or ?title=) is optional. New artifacts are private unless you pass
# ?visibility=public, ?visibility=password&password=<pw>, or ?visibility=password&shared_key=<name>.
curl -sS -X POST "$OPENARTIFACT_URL/api/artifacts?visibility=public" \
  -H "Authorization: Bearer $OPENARTIFACT_TOKEN" \
  -H "Content-Type: application/zip" \
  -H "X-Title: Q3 revenue report" \
  --data-binary @artifact.zip
# → {"id":"BtJU...","url":"/a/BtJU.../","files":4,"size":183021}
```

A single self-contained HTML file still works: POST it with `Content-Type: text/html` and it
becomes `index.html`.

To publish into a specific dir instead, use the dir-scoped route with the same body, query and
response. Find the dir's id first — `GET /api/dirs` returns the whole tree, flat; the Home dir has
`"is_home": true` and a `parent_id` of `null`:

```bash
curl -sS "$OPENARTIFACT_URL/api/dirs" -H "Authorization: Bearer $OPENARTIFACT_TOKEN"
# → [{"id":"S7pK...","name":"Home","parent_id":null,"created_at":"...","artifact_count":3,"is_home":true,"content_updated_at":"..."},
#    {"id":"nQ4c...","name":"Client demos","parent_id":null,"created_at":"...","artifact_count":0,"is_home":false,"content_updated_at":null}]

curl -sS -X POST "$OPENARTIFACT_URL/api/dirs/<dirId>/artifacts?visibility=public" \
  -H "Authorization: Bearer $OPENARTIFACT_TOKEN" \
  -H "Content-Type: application/zip" \
  -H "X-Title: Q3 revenue report" \
  --data-binary @artifact.zip
```

The shareable link is `$OPENARTIFACT_URL` + `url`. Give that to the user. A private artifact
answers `404` to everyone but you — make it `public` or `password` (below) before sharing.

## Update an artifact (same link)

```bash
# Replace the whole bundle (every existing file is removed first)
curl -sS -X PUT "$OPENARTIFACT_URL/api/artifacts/<id>" \
  -H "Authorization: Bearer $OPENARTIFACT_TOKEN" -H "Content-Type: application/zip" \
  --data-binary @artifact.zip

# Replace only index.html, keeping the other files
curl -sS -X PUT "$OPENARTIFACT_URL/api/artifacts/<id>" \
  -H "Authorization: Bearer $OPENARTIFACT_TOKEN" -H "Content-Type: text/html; charset=utf-8" \
  --data-binary @index.html

# Add or replace one file
curl -sS -X PUT "$OPENARTIFACT_URL/api/artifacts/<id>/files/img/chart.png" \
  -H "Authorization: Bearer $OPENARTIFACT_TOKEN" -H "Content-Type: image/png" \
  --data-binary @chart.png

# Remove one file (index.html cannot be removed)
curl -sS -X DELETE "$OPENARTIFACT_URL/api/artifacts/<id>/files/img/old.png" \
  -H "Authorization: Bearer $OPENARTIFACT_TOKEN"

# List an artifact's files
curl -sS "$OPENARTIFACT_URL/api/artifacts/<id>/files" -H "Authorization: Bearer $OPENARTIFACT_TOKEN"

# The 20 artifacts whose content changed most recently, across every dir (each row carries dir_id and dir_name)
curl -sS "$OPENARTIFACT_URL/api/artifacts/recent" -H "Authorization: Bearer $OPENARTIFACT_TOKEN"

# Rename, or move to another dir
curl -sS -X PATCH "$OPENARTIFACT_URL/api/artifacts/<id>" \
  -H "Authorization: Bearer $OPENARTIFACT_TOKEN" -H "Content-Type: application/json" \
  -d '{"title":"New title","dir_id":"<otherDirId>"}'

# Change who can open the link: private | public | password
curl -sS -X PATCH "$OPENARTIFACT_URL/api/artifacts/<id>" \
  -H "Authorization: Bearer $OPENARTIFACT_TOKEN" -H "Content-Type: application/json" \
  -d '{"visibility":"public"}'

# Lock with a password (required when switching to password), or rotate an existing one.
# Rotating signs out everyone who had unlocked it. Switching to public/private clears the password,
# so locking again always needs a fresh one.
curl -sS -X PATCH "$OPENARTIFACT_URL/api/artifacts/<id>" \
  -H "Authorization: Bearer $OPENARTIFACT_TOKEN" -H "Content-Type: application/json" \
  -d '{"visibility":"password","password":"s3cret"}'

# Or lock with one of the user's shared keys instead (id from GET /api/shared-keys, below).
# password and shared_key_id in the same request → 400 use either a password or a shared key, not both
curl -sS -X PATCH "$OPENARTIFACT_URL/api/artifacts/<id>" \
  -H "Authorization: Bearer $OPENARTIFACT_TOKEN" -H "Content-Type: application/json" \
  -d '{"visibility":"password","shared_key_id":"<keyId>"}'

# Delete (the link stops working immediately)
curl -sS -X DELETE "$OPENARTIFACT_URL/api/artifacts/<id>" -H "Authorization: Bearer $OPENARTIFACT_TOKEN"
```

## Dirs

Home is the root of every dir: it is depth 1 and the tree is at most 5 deep, so four levels of your own
dirs fit beneath it. Creating or moving beyond that is `400 max dir depth is 5`; moving a dir into itself
or a descendant is `400 cannot move a dir into itself`. Home is fixed: renaming it is `400 the Home dir
cannot be renamed`, moving it is `400 the Home dir cannot be moved`, and deleting it (even with
`?force=1`) is `400 the Home dir cannot be deleted`. Its contents — sub-dirs and artifacts — are
ordinary and delete normally.

```bash
# Create a dir under Home (omitting parent_id means Home; the response carries Home's id)
curl -sS -X POST "$OPENARTIFACT_URL/api/dirs" \
  -H "Authorization: Bearer $OPENARTIFACT_TOKEN" -H "Content-Type: application/json" \
  -d '{"name":"Weekly reports"}'
# → {"id":"...","name":"Weekly reports","parent_id":"<homeId>"}

# Create a sub-dir
curl -sS -X POST "$OPENARTIFACT_URL/api/dirs" \
  -H "Authorization: Bearer $OPENARTIFACT_TOKEN" -H "Content-Type: application/json" \
  -d '{"name":"2026 Q3","parent_id":"<dirId>"}'
# → {"id":"...","name":"2026 Q3","parent_id":"<dirId>"}

# Inspect one dir: its ancestors (root first), child dirs, and artifacts (each with visibility)
curl -sS "$OPENARTIFACT_URL/api/dirs/<dirId>" -H "Authorization: Bearer $OPENARTIFACT_TOKEN"
# → {"dir":{...},"ancestors":[...],"children":[...],"artifacts":[{"id":"...","title":"...","visibility":"public",...}]}

# Rename. Include parent_id to move (null = move under Home); omit it to only rename.
curl -sS -X PATCH "$OPENARTIFACT_URL/api/dirs/<dirId>" \
  -H "Authorization: Bearer $OPENARTIFACT_TOKEN" -H "Content-Type: application/json" \
  -d '{"name":"Reports","parent_id":"<newParentId>"}'

# Delete an empty dir → 204. A dir with sub-dirs or artifacts answers
# 409 {"error":"dir not empty","dirs":N,"artifacts":M}; add ?force=1 to delete the whole branch.
curl -sS -X DELETE "$OPENARTIFACT_URL/api/dirs/<dirId>?force=1" -H "Authorization: Bearer $OPENARTIFACT_TOKEN"
```

## Shared keys

A shared key is a named password the user owns; any number of their password artifacts can point at
it instead of carrying their own. Attaching one on upload means the person already knows the password
to hand out. Unlocking is still per artifact: a visitor who unlocked one artifact must enter the same
password again on a sibling that uses the same key.

**Creating, renaming, rotating and deleting keys is a person's job, done in Settings.** Those routes
(`POST`, `PATCH`, `DELETE /api/shared-keys`) accept only a signed-in browser session; a token gets
`403 {"error":"managing shared keys requires signing in"}`. If the key you need does not exist, ask
the user to create it in Settings. A token can list keys and attach them:

```bash
# Discover the user's keys by name. artifact_count is how many artifacts already use each one.
curl -sS "$OPENARTIFACT_URL/api/shared-keys" -H "Authorization: Bearer $OPENARTIFACT_TOKEN"
# → [{"id":"kQ2m...","name":"Client demos","artifact_count":2,"created_at":"...","updated_at":"..."}]

# Publish already locked with that key. Needs visibility=password; combining it with &password= is a
# 400, and a name that is not one of the user's keys is a 404.
curl -sS -X POST "$OPENARTIFACT_URL/api/artifacts?visibility=password&shared_key=Client%20demos" \
  -H "Authorization: Bearer $OPENARTIFACT_TOKEN" -H "Content-Type: application/zip" \
  --data-binary @artifact.zip

# Attach a key to an existing artifact (see PATCH above), by id rather than name:
#   {"visibility":"password","shared_key_id":"<keyId>"}
# Artifact metadata reports the attachment as "shared_key": {"id","name"} or null.

# Which artifacts use a key
curl -sS "$OPENARTIFACT_URL/api/shared-keys/<keyId>/artifacts" -H "Authorization: Bearer $OPENARTIFACT_TOKEN"
# → [{"id":"...","title":"...","dir_id":"..."}]
```

When the user rotates a key in Settings, everyone who had unlocked any of its artifacts is signed out
of all of them. When they delete a key, its artifacts become `private`.

## Rules

- `index.html` must be at the zip root. Reference assets with relative paths (`img/a.png`,
  `./style.css`). Absolute paths, `..`, and backslashes are rejected: `400 invalid path: <path>`.
- Limits: **15 MB per file, 50 MB per artifact** → `413`. Nothing is written if a bundle is rejected.
- Content types come from the file extension (html css js json svg png jpg gif webp avif ico woff
  woff2 ttf otf txt md csv xml webmanifest mp4 webm mp3 wav pdf). Unknown → `application/octet-stream`.
- You can only touch dirs, artifacts and shared keys owned by the token's user — admin grants user
  management, not access to other users' content. Anything else is `404` — existence is not disclosed.
  The only `403` is creating, changing or deleting a shared key with a token (a person does that in Settings).
- Errors are JSON: `{"error":"<message>"}`. `401` means the token is missing, wrong, or revoked.
- Titles: plain text; shown in the owner's admin UI and on the unlock page of a password artifact. The
  HTML's own `<title>` is untouched.

## Reference

| Method | Path | Body | Returns |
|---|---|---|---|
| GET | /api/me | — | current user |
| GET | /api/dirs | — | [{id, name, parent_id, created_at, artifact_count, is_home, content_updated_at}] — your whole tree, flat; exactly one dir has is_home: true; content_updated_at is the newest artifact anywhere under that dir (its subtree), null when there is none |
| POST | /api/dirs | {name, parent_id?} | 201 {id, name, parent_id} |
| GET | /api/dirs/:id | — | {dir, ancestors[], children[], artifacts[]} |
| PATCH | /api/dirs/:id | {name?, parent_id?} | {id, name, parent_id}; on Home, name → 400 the Home dir cannot be renamed, parent_id → 400 the Home dir cannot be moved |
| DELETE | /api/dirs/:id[?force=1] | — | 204, or 409 {error, dirs, artifacts} when not empty; on Home → 400 the Home dir cannot be deleted |
| POST | /api/artifacts[?title=&visibility=&password= \| &shared_key=<name>] | zip or HTML (+ X-Title header) | 201 {id, url, files, size} — into your Home |
| POST | /api/dirs/:id/artifacts[?title=&visibility=&password= \| &shared_key=<name>] | zip or HTML (+ X-Title header) | 201 {id, url, files, size} — into that dir |
| GET | /api/artifacts/:id | — | metadata incl. visibility, shared_key ({id, name} \| null), files, url |
| PUT | /api/artifacts/:id | zip (replace all) or HTML (index.html only) | {id, url, files, size} |
| GET | /api/artifacts/:id/files | — | [{path, size, content_type, updated_at}] |
| PUT | /api/artifacts/:id/files/<path> | file bytes | {path, size, content_type} |
| DELETE | /api/artifacts/:id/files/<path> | — | 204 |
| PATCH | /api/artifacts/:id | {title?, dir_id?, visibility?, password?, shared_key_id?} | {id, title, dir_id, visibility} |
| DELETE | /api/artifacts/:id | — | {ok:true} |
| GET | /api/shared-keys | — | [{id, name, artifact_count, created_at, updated_at}] |
| GET | /api/shared-keys/:id/artifacts | — | [{id, title, dir_id}] |
| POST / PATCH / DELETE | /api/shared-keys[/:id] | session only | 403 managing shared keys requires signing in — done by a person in Settings |
