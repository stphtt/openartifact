import { strToU8 } from "fflate";
import { describe, expect, it } from "vitest";
import { contentTypeFor, normalizePath, parseBundle } from "../src/bundle.js";
import { hashIterations, hashPassword, passwordIterations, sign, unsign, verifyPassword } from "../src/crypto.js";
import { newId } from "../src/ids.js";
import { zip } from "./helpers.js";

describe("normalizePath", () => {
	it("accepts canonical relative paths and strips one leading ./", () => {
		expect(normalizePath("index.html")).toBe("index.html");
		expect(normalizePath("./css/site.css")).toBe("css/site.css");
		expect(normalizePath("a/b/c.png")).toBe("a/b/c.png");
	});
	it.each([
		["empty", ""],
		["absolute", "/etc/passwd"],
		["parent traversal", "../secret"],
		["nested traversal", "a/../../b"],
		["dot segment", "a/./b"],
		["double slash", "a//b"],
		["trailing slash", "a/"],
		["backslash", "a\\b"],
		["NUL byte", "a\0b"],
		["second leading ./", "././a"],
	])("rejects %s", (_name, path) => {
		expect(normalizePath(path)).toBeNull();
	});
	it("rejects paths that are too long or too deep", () => {
		expect(normalizePath("a".repeat(513))).toBeNull();
		expect(normalizePath("a".repeat(256))).toBeNull();
		expect(normalizePath(Array(33).fill("d").join("/"))).toBeNull();
		expect(normalizePath(Array(32).fill("d").join("/"))).not.toBeNull();
	});
});

describe("parseBundle", () => {
	it("returns sorted entries with content types and a total", () => {
		const r = parseBundle(zip({ "index.html": "<p>hi</p>", "css/a.css": "a{}" }));
		expect(r.ok).toBe(true);
		expect(r.entries.map((e) => e.path)).toEqual(["css/a.css", "index.html"]);
		expect(r.entries[0].contentType).toBe("text/css; charset=utf-8");
		expect(r.total).toBe(12);
	});
	it("requires index.html", () => {
		expect(parseBundle(zip({ "a.txt": "x" }))).toMatchObject({ ok: false, status: 400, error: "bundle must contain index.html" });
	});
	it("rejects garbage", () => {
		expect(parseBundle(strToU8("PK\u0003\u0004 not a zip"))).toMatchObject({ ok: false, status: 400, error: "invalid zip" });
	});
	it("rejects entries that escape the artifact", () => {
		expect(parseBundle(zip({ "index.html": "x", "../evil.html": "x" }))).toMatchObject({ ok: false, status: 400 });
	});
	it("keeps empty files and skips macOS junk and directories", () => {
		const r = parseBundle(zip({ "index.html": "x", "empty.css": "", "__MACOSX/._index.html": "junk", ".DS_Store": "junk", "sub/.DS_Store": "junk" }));
		expect(r.entries.map((e) => e.path)).toEqual(["empty.css", "index.html"]);
	});
	it("refuses a file over 15 MB before inflating it", () => {
		const r = parseBundle(zip({ "index.html": "x", "big.bin": new Uint8Array(15 * 1024 * 1024 + 1) }));
		expect(r).toMatchObject({ ok: false, status: 413, error: "file exceeds 15 MB: big.bin" });
	});
	it("refuses more than 1000 files", () => {
		const files = { "index.html": "x" };
		for (let i = 0; i < 1000; i++) files[`f/${i}.txt`] = "x";
		expect(parseBundle(zip(files))).toMatchObject({ ok: false, status: 413, error: "bundle exceeds 1000 files" });
	});
});

describe("contentTypeFor", () => {
	it("maps known extensions case-insensitively and defaults to octet-stream", () => {
		expect(contentTypeFor("A.HTML")).toBe("text/html; charset=utf-8");
		expect(contentTypeFor("x.unknown")).toBe("application/octet-stream");
		expect(contentTypeFor("noext")).toBe("application/octet-stream");
	});
});

describe("crypto", () => {
	it("verifies the right password only", async () => {
		const h = await hashPassword("s3cret");
		expect(await verifyPassword("s3cret", h)).toBe(true);
		expect(await verifyPassword("S3cret", h)).toBe(false);
		expect(await verifyPassword("s3cret", "not-a-hash")).toBe(false);
		expect(await verifyPassword("s3cret", "pbkdf2$999999999$AAAA$AAAA")).toBe(false);
	});
	it("records the iteration count it used", async () => {
		expect(hashIterations(await hashPassword("x"))).toBe(100000);
		expect(hashIterations(await hashPassword("x", 150000))).toBe(150000);
		expect(passwordIterations({})).toBe(100000);
		expect(passwordIterations({ PBKDF2_ITERATIONS: "600000" })).toBe(600000);
		expect(passwordIterations({ PBKDF2_ITERATIONS: "5" })).toBe(100000);
	});
	it("rejects a tampered or wrongly keyed signature", async () => {
		const signed = await sign("artifact:123", "k1");
		expect(await unsign(signed, "k1")).toBe("artifact:123");
		expect(await unsign(signed, "k2")).toBeNull();
		expect(await unsign(signed.replace("artifact", "artifacu"), "k1")).toBeNull();
		expect(await unsign("no-dot", "k1")).toBeNull();
	});
});

describe("newId", () => {
	it("returns 16 base58 characters, different each time", () => {
		const ids = new Set(Array.from({ length: 200 }, newId));
		expect(ids.size).toBe(200);
		for (const id of ids) expect(id).toMatch(/^[1-9A-HJ-NP-Za-km-z]{16}$/);
	});
});
