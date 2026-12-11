import { env } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { call } from "./helpers.js";

const html = { headers: { accept: "text/html" } };

/** A real hashed script from the built app shell, so the test follows whatever the last build produced. */
async function realAssetPath() {
	const shell = await (await env.ASSETS.fetch("http://x/")).text();
	const match = shell.match(/\/assets\/[^"']+\.js/);
	if (!match) throw new Error("no /assets/*.js in the built shell; run the frontend build first");
	return match[0];
}

describe("the 404 page for a dead share link", () => {
	it("is the app shell with status 404 and the same security headers as every other page", async () => {
		const res = await call("/a/doesNotExist0000", html);
		expect(res.status).toBe(404);
		expect(res.headers.get("content-type")).toContain("text/html");
		expect(res.headers.get("cache-control")).toBe("no-store");
		expect(res.headers.get("content-security-policy")).toBe("frame-ancestors 'none'");
		expect(res.headers.get("x-content-type-options")).toBe("nosniff");
		expect(res.headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
		expect(await res.text()).toContain('<div id="root">');
	});
});

describe("/assets/*", () => {
	it("answers a missing file with a 404 that is never cached, not the app shell", async () => {
		const res = await call("/assets/index-doesnotexist.js", { headers: { accept: "*/*" } });
		expect(res.status).toBe(404);
		expect(res.headers.get("cache-control")).toBe("no-store");
		expect(res.headers.get("content-type") ?? "").not.toContain("text/html");
	});
	it("serves an existing hashed file with a long immutable cache and nosniff", async () => {
		const res = await call(await realAssetPath(), { headers: { accept: "*/*" } });
		expect(res.status).toBe(200);
		expect(res.headers.get("content-type")).toContain("javascript");
		expect(res.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
		expect(res.headers.get("x-content-type-options")).toBe("nosniff");
	});
});
