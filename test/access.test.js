import { env } from "cloudflare:test";
import { beforeAll, describe, expect, it } from "vitest";
import { PASSWORD, call, cookieFrom, freshIp, login, makeUser, previewToken, upload, zip } from "./helpers.js";

let alice, bob, admin;
beforeAll(async () => {
	alice = await makeUser();
	bob = await makeUser();
	admin = await makeUser({ admin: true });
});

describe("who can open an artifact", () => {
	it("private: owner only; everyone else gets the same 404 as a missing id", async () => {
		const id = await upload(alice.cookie);
		for (const path of [`/a/${id}`, `/raw/${id}/`, `/a/${id}/index.html`]) {
			expect((await call(path, { as: alice.cookie })).status).toBe(200);
			expect((await call(path)).status).toBe(404);
			expect((await call(path, { as: bob.cookie })).status).toBe(404);
			expect((await call(path, { as: admin.cookie })).status).toBe(404);
		}
		expect(await (await call(`/raw/${id}/`)).json()).toEqual(await (await call("/raw/doesNotExist0000/")).json());
	});
	it("public: anyone", async () => {
		const id = await upload(alice.cookie, "<p>pub</p>", "?visibility=public");
		const res = await call(`/raw/${id}/`);
		expect(res.status).toBe(200);
		expect(await res.text()).toBe("<p>pub</p>");
	});
	it("password: redirect to unlock, wrong password refused, right password unlocks only that artifact", async () => {
		const id = await upload(alice.cookie, "<p>locked</p>", "?visibility=password&password=open%20sesame");
		const other = await upload(alice.cookie, "<p>other</p>", "?visibility=password&password=other-pass");

		const anon = await call(`/raw/${id}/`);
		expect(anon.status).toBe(302);
		expect(anon.headers.get("location")).toBe(`/unlock/${id}?next=${encodeURIComponent(`/raw/${id}/`)}`);

		const wrong = await call(`/api/unlock/${id}`, { method: "POST", json: { password: "nope" }, headers: { "cf-connecting-ip": freshIp() } });
		expect(wrong.status).toBe(401);

		const right = await call(`/api/unlock/${id}`, { method: "POST", json: { password: "open sesame" }, headers: { "cf-connecting-ip": freshIp() } });
		expect(right.status).toBe(204);
		const unlock = cookieFrom(right);
		expect((await call(`/raw/${id}/`, { as: unlock })).status).toBe(200);
		expect((await call(`/raw/${other}/`, { as: unlock })).status).toBe(302);

		// Changing the password invalidates cookies minted for the old one.
		await call(`/api/artifacts/${id}`, { as: alice.cookie, method: "PATCH", json: { visibility: "password", password: "new password" } });
		expect((await call(`/raw/${id}/`, { as: unlock })).status).toBe(302);
	});
	it("uploading with password visibility but no password is refused", async () => {
		const res = await call("/api/artifacts?visibility=password", { as: alice.cookie, method: "POST", body: "x" });
		expect(res.status).toBe(400);
	});
	it("serves stored files sandboxed, so artifact scripts never run with the app's origin", async () => {
		const id = await upload(alice.cookie, "<script>1</script>", "?visibility=public");
		for (const path of [`/raw/${id}/`, `/a/${id}/index.html`, `/preview/${await previewToken(id, Date.now() + 60000)}/`]) {
			const res = await call(path);
			expect(res.status).toBe(200);
			expect(res.headers.get("content-security-policy")).toBe("sandbox allow-scripts allow-forms allow-popups");
			expect(res.headers.get("x-content-type-options")).toBe("nosniff");
		}
		const frame = await (await call(`/a/${id}`, { headers: { accept: "text/html" } })).text();
		expect(frame).toContain('sandbox="allow-scripts allow-forms allow-popups"');
		expect(frame).not.toContain("allow-same-origin");
	});
	it("the viewer passes its #section into the frame and accepts one back only from that frame", async () => {
		const id = await upload(alice.cookie, "<p>x</p>", "?visibility=public");
		const frame = await (await call(`/a/${id}`, { headers: { accept: "text/html" } })).text();
		const script = frame.slice(frame.indexOf("<script>") + 8, frame.indexOf("</script>"));
		const listeners = {};
		const iframe = { contentWindow: {}, src: "", getAttribute: () => "/preview/tok/" };
		const location = { hash: "#schedule" };
		const replaced = [];
		new Function("document", "location", "history", "addEventListener", script)(
			{ querySelector: () => iframe },
			location,
			{ state: null, replaceState: (_s, _t, url) => replaced.push(url) },
			(type, fn) => (listeners[type] = fn)
		);
		expect(iframe.src).toBe("/preview/tok/#schedule");
		listeners.message({ source: {}, data: { type: "openartifact:hash", hash: "#races" } });
		listeners.message({ source: iframe.contentWindow, data: { type: "openartifact:hash", hash: "/admin" } });
		listeners.message({ source: iframe.contentWindow, data: { type: "openartifact:hash", hash: "#a b" } });
		expect(replaced).toEqual([]);
		listeners.message({ source: iframe.contentWindow, data: { type: "openartifact:hash", hash: "#races" } });
		expect(replaced).toEqual(["#races"]);
		location.hash = "#budget";
		listeners.hashchange();
		expect(iframe.src).toBe("/preview/tok/#budget");
	});
});

describe("preview tokens", () => {
	it("grant one artifact until they expire, and cannot be forged", async () => {
		const id = await upload(alice.cookie);
		const good = await previewToken(id, Date.now() + 60000);
		expect((await call(`/preview/${good}/`)).status).toBe(200);
		expect((await call(`/preview/${await previewToken(id, Date.now() - 1)}/`)).status).toBe(404);
		expect((await call(`/preview/${good.slice(0, -2)}xx/`)).status).toBe(404);
		expect((await call(`/preview/${id}:${Date.now() + 60000}.AAAA/`)).status).toBe(404);
		expect((await call(`/preview/${good}/../../api/me`)).status).not.toBe(200);
	});
});

describe("API ownership", () => {
	it("hides other users' artifacts, dirs and shared keys, including from admins", async () => {
		const id = await upload(alice.cookie);
		const key = await (await call("/api/shared-keys", { as: alice.cookie, method: "POST", json: { name: "k1", password: "pw" } })).json();
		for (const who of [bob.cookie, admin.cookie]) {
			expect((await call(`/api/artifacts/${id}`, { as: who })).status).toBe(404);
			expect((await call(`/api/artifacts/${id}`, { as: who, method: "PATCH", json: { title: "x" } })).status).toBe(404);
			expect((await call(`/api/artifacts/${id}`, { as: who, method: "PUT", body: "x" })).status).toBe(404);
			expect((await call(`/api/artifacts/${id}`, { as: who, method: "DELETE" })).status).toBe(404);
			expect((await call(`/api/artifacts/${id}/files/x.txt`, { as: who, method: "PUT", body: "x" })).status).toBe(404);
			expect((await call(`/api/dirs/${alice.homeId}`, { as: who })).status).toBe(404);
			expect((await call(`/api/dirs/${alice.homeId}/artifacts`, { as: who, method: "POST", body: "x" })).status).toBe(404);
			expect((await call(`/api/shared-keys/${key.id}/artifacts`, { as: who })).status).toBe(404);
			expect((await call(`/api/artifacts/${id}`, { as: who, method: "PATCH", json: { visibility: "password", shared_key_id: key.id } })).status).toBe(404);
		}
		expect((await call(`/api/artifacts/${id}`, { as: alice.cookie })).status).toBe(200);
	});
	it("refuses to move an artifact or dir into someone else's dir", async () => {
		const id = await upload(bob.cookie);
		expect((await call(`/api/artifacts/${id}`, { as: bob.cookie, method: "PATCH", json: { dir_id: alice.homeId } })).status).toBe(404);
		expect((await call("/api/dirs", { as: bob.cookie, method: "POST", json: { name: "x", parent_id: alice.homeId } })).status).toBe(404);
	});
	it("requires authentication for every /api route except the public ones", async () => {
		for (const path of ["/api/dirs", "/api/artifacts/recent", "/api/users", "/api/shared-keys", "/api/me", "/api/me/tokens"]) expect((await call(path)).status).toBe(401);
		expect((await call("/api/healthz")).status).toBe(200);
	});
	it("keeps user management admin-only", async () => {
		expect((await call("/api/users", { as: alice.cookie })).status).toBe(403);
		expect((await call("/api/users", { as: alice.cookie, method: "POST", json: { username: "x", password: "longenough" } })).status).toBe(403);
		expect((await call(`/api/users/${bob.id}`, { as: alice.cookie, method: "DELETE" })).status).toBe(403);
		expect((await call(`/api/users/${bob.id}/tokens`, { as: alice.cookie, method: "POST" })).status).toBe(403);
		expect((await call("/api/users", { as: admin.cookie })).status).toBe(200);
	});
});

describe("sessions and tokens", () => {
	it("rejects forged and legacy cookies", async () => {
		expect((await call("/api/me", { as: `sess=${alice.id}.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA` })).status).toBe(401);
		expect((await call("/api/me", { as: "sess=s:whatever.AAAA" })).status).toBe(401);
	});
	it("logout revokes the session on the server", async () => {
		const u = await makeUser();
		const second = await login(u.username);
		expect((await call("/api/logout", { as: u.cookie, method: "POST" })).status).toBe(204);
		expect((await call("/api/me", { as: u.cookie })).status).toBe(401);
		expect((await call("/api/me", { as: second })).status).toBe(200);
	});
	it("expired sessions stop working", async () => {
		const u = await makeUser();
		await env.DB.prepare("UPDATE sessions SET expires_at = ? WHERE user_id = ?").bind(Date.now() - 1, u.id).run();
		expect((await call("/api/me", { as: u.cookie })).status).toBe(401);
	});
	it("a password change signs out every other session and needs the current password", async () => {
		const u = await makeUser();
		const other = await login(u.username);
		const bad = await call("/api/me/password", { as: u.cookie, method: "POST", json: { current_password: "wrong", new_password: "another long one" }, headers: { "cf-connecting-ip": freshIp() } });
		expect(bad.status).toBe(401);
		const ok = await call("/api/me/password", { as: u.cookie, method: "POST", json: { current_password: PASSWORD, new_password: "another long one" }, headers: { "cf-connecting-ip": freshIp() } });
		expect(ok.status).toBe(204);
		expect((await call("/api/me", { as: u.cookie })).status).toBe(401);
		expect((await call("/api/me", { as: other })).status).toBe(401);
		expect((await call("/api/me", { as: cookieFrom(ok) })).status).toBe(200);
		expect(await login(u.username, "another long one")).toBeTruthy();
	});
	it("bot tokens authenticate but cannot do session-only actions", async () => {
		const u = await makeUser();
		const { token } = await (await call("/api/me/tokens", { as: u.cookie, method: "POST", json: { name: "ci" } })).json();
		expect(token).toMatch(/^artk_/);
		expect((await call("/api/me", { as: { token } })).status).toBe(200);
		expect((await call("/api/artifacts", { as: { token }, method: "POST", body: "x" })).status).toBe(201);
		expect((await call("/api/shared-keys", { as: { token }, method: "POST", json: { name: "k", password: "p" } })).status).toBe(403);
		expect((await call("/api/me/tokens", { as: { token }, method: "POST" })).status).toBe(403);
		expect((await call("/api/me/password", { as: { token }, method: "POST", json: {} })).status).toBe(403);
		expect((await call("/api/me", { as: { token: "artk_notARealToken" } })).status).toBe(401);
		const [{ id }] = await (await call("/api/me/tokens", { as: u.cookie })).json();
		expect((await call(`/api/me/tokens/${id}`, { as: alice.cookie, method: "DELETE" })).status).toBe(404);
		expect((await call(`/api/me/tokens/${id}`, { as: u.cookie, method: "DELETE" })).status).toBe(204);
		expect((await call("/api/me", { as: { token } })).status).toBe(401);
	});
	it("usernames are case-insensitive", async () => {
		const name = `Case_${Date.now()}`;
		const create = (username) => call("/api/users", { as: admin.cookie, method: "POST", json: { username, password: PASSWORD } });
		expect((await create(name)).status).toBe(201);
		expect((await create(name.toUpperCase())).status).toBe(409);
		expect(await login(name.toLowerCase())).toBeTruthy();
	});
	it("throttles repeated login attempts from one address", async () => {
		const ip = freshIp();
		const statuses = [];
		for (let i = 0; i < 12; i++) statuses.push((await call("/api/login", { method: "POST", json: { username: alice.username, password: "bad" }, headers: { "cf-connecting-ip": ip } })).status);
		expect(statuses.slice(0, 10)).toEqual(Array(10).fill(401));
		expect(statuses.slice(10)).toEqual([429, 429]);
	});
	it("deleting a user removes their content and sessions", async () => {
		const u = await makeUser();
		const id = await upload(u.cookie, "<p>x</p>", "?visibility=public");
		expect((await call(`/api/users/${u.id}`, { as: admin.cookie, method: "DELETE" })).status).toBe(204);
		expect((await call("/api/me", { as: u.cookie })).status).toBe(401);
		expect((await call(`/raw/${id}/`)).status).toBe(404);
		expect(await env.BUCKET.get(`artifacts/${id}/index.html`)).toBeNull();
		expect((await call(`/api/users/${admin.id}`, { as: admin.cookie, method: "DELETE" })).status).toBe(400);
	});
});

describe("content", () => {
	it("replacing with a zip drops files that are gone and keeps empty ones", async () => {
		const id = await upload(alice.cookie, zip({ "index.html": "v1", "old.js": "1", "a.css": "a{}" }));
		const res = await call(`/api/artifacts/${id}`, { as: alice.cookie, method: "PUT", body: zip({ "index.html": "v2", "new.js": "2", "empty.css": "" }) });
		expect(res.status).toBe(200);
		const files = await (await call(`/api/artifacts/${id}/files`, { as: alice.cookie })).json();
		expect(files.map((f) => f.path)).toEqual(["empty.css", "index.html", "new.js"]);
		expect(await (await call(`/raw/${id}/`, { as: alice.cookie })).text()).toBe("v2");
		expect((await call(`/raw/${id}/old.js`, { as: alice.cookie })).status).toBe(404);
		expect((await call(`/raw/${id}/empty.css`, { as: alice.cookie })).status).toBe(200);
		expect(await env.BUCKET.get(`artifacts/${id}/old.js`)).toBeNull();
	});
	it("a rejected replacement leaves the previous version intact", async () => {
		const id = await upload(alice.cookie, zip({ "index.html": "keep me", "a.css": "a{}" }));
		expect((await call(`/api/artifacts/${id}`, { as: alice.cookie, method: "PUT", body: zip({ "a.txt": "no index" }) })).status).toBe(400);
		expect(await (await call(`/raw/${id}/`, { as: alice.cookie })).text()).toBe("keep me");
	});
	it("rejects unsafe file paths with 400", async () => {
		const id = await upload(alice.cookie);
		for (const p of ["..%2Fevil.html", "a%2F..%2F..%2Fb", "a%5Cb", "%E0%A4%A"]) expect((await call(`/api/artifacts/${id}/files/${p}`, { as: alice.cookie, method: "PUT", body: "x" })).status).toBe(400);
		expect((await call(`/raw/${id}/..%2F..%2Fapi%2Fme`, { as: alice.cookie })).status).toBe(404);
	});
	it("answers range and conditional requests", async () => {
		const id = await upload(alice.cookie, "0123456789", "?visibility=public");
		const full = await call(`/raw/${id}/`);
		const etag = full.headers.get("etag");
		expect(etag).toBeTruthy();
		expect(full.headers.get("accept-ranges")).toBe("bytes");
		await full.text();

		const part = await call(`/raw/${id}/`, { headers: { range: "bytes=2-5" } });
		expect(part.status).toBe(206);
		expect(part.headers.get("content-range")).toBe("bytes 2-5/10");
		expect(await part.text()).toBe("2345");

		const tail = await call(`/raw/${id}/`, { headers: { range: "bytes=-3" } });
		expect(tail.status).toBe(206);
		expect(tail.headers.get("content-range")).toBe("bytes 7-9/10");
		expect(await tail.text()).toBe("789");

		const stale = await call(`/raw/${id}/`, { headers: { range: "bytes=2-5", "if-range": '"other"' } });
		expect(stale.status).toBe(200);
		expect(await stale.text()).toBe("0123456789");

		const beyond = await call(`/raw/${id}/`, { headers: { range: "bytes=50-" } });
		expect(beyond.status).toBe(416);
		expect(beyond.headers.get("content-range")).toBe("bytes */10");

		expect((await call(`/raw/${id}/`, { headers: { "if-none-match": etag } })).status).toBe(304);
		const changed = await call(`/raw/${id}/`, { headers: { "if-none-match": '"other"' } });
		expect(changed.status).toBe(200);
		await changed.text();
	});
	it("handles a dir with more than 100 artifacts", async () => {
		const u = await makeUser();
		const dir = await (await call("/api/dirs", { as: u.cookie, method: "POST", json: { name: "big" } })).json();
		await env.DB.prepare("WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 120) INSERT INTO artifacts (id, dir_id, title, r2_key, size) SELECT 'bulk' || printf('%012d', i) || ?, ?, 't', 'artifacts/x/', 0 FROM n").bind(String(u.id), dir.id).run();
		const stats = await call(`/api/dirs/${dir.id}/stats`, { as: u.cookie });
		expect(stats.status).toBe(200);
		expect((await stats.json()).artifacts).toHaveLength(120);
		expect((await call(`/api/dirs/${dir.id}`, { as: u.cookie, method: "DELETE" })).status).toBe(409);
		expect((await call(`/api/dirs/${dir.id}?force=1`, { as: u.cookie, method: "DELETE" })).status).toBe(204);
	});
});

describe("bad input is a 400, never a 500", () => {
	it.each([
		["POST", "/api/dirs", { name: { a: 1 } }],
		["POST", "/api/dirs", { name: "ok", parent_id: { a: 1 } }],
		["POST", "/api/dirs", { name: "ok", parent_id: 5 }],
		["POST", "/api/shared-keys", { name: ["x"], password: "p" }],
		["POST", "/api/users", { username: { a: 1 }, password: "longenough" }],
		["POST", "/api/users", { username: "ok_name", password: "short" }],
	])("%s %s %j", async (method, path, json) => {
		expect((await call(path, { as: admin.cookie, method, json })).status).toBe(400);
	});
	it("PATCH bodies with wrong types", async () => {
		const id = await upload(admin.cookie);
		const dir = await (await call("/api/dirs", { as: admin.cookie, method: "POST", json: { name: "d" } })).json();
		const patch = (path, json) => call(path, { as: admin.cookie, method: "PATCH", json });
		expect((await patch(`/api/artifacts/${id}`, { dir_id: { a: 1 } })).status).toBe(400);
		expect((await patch(`/api/artifacts/${id}`, { dir_id: 7 })).status).toBe(400);
		expect((await patch(`/api/artifacts/${id}`, { title: 123 })).status).toBe(400);
		expect((await patch(`/api/artifacts/${id}`, { visibility: "password", shared_key_id: 5 })).status).toBe(400);
		expect((await patch(`/api/dirs/${dir.id}`, { parent_id: [1] })).status).toBe(400);
		expect((await patch(`/api/dirs/${dir.id}`, { name: 5 })).status).toBe(400);
		expect((await call("/api/users", { as: admin.cookie, method: "POST", body: "not json" })).status).toBe(400);
	});
});
