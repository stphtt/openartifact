import { unzipSync } from "fflate";

var TYPES = {
	html: "text/html; charset=utf-8",
	htm: "text/html; charset=utf-8",
	css: "text/css; charset=utf-8",
	js: "text/javascript; charset=utf-8",
	mjs: "text/javascript; charset=utf-8",
	json: "application/json",
	svg: "image/svg+xml",
	png: "image/png",
	jpg: "image/jpeg",
	jpeg: "image/jpeg",
	gif: "image/gif",
	webp: "image/webp",
	avif: "image/avif",
	ico: "image/x-icon",
	woff: "font/woff",
	woff2: "font/woff2",
	ttf: "font/ttf",
	otf: "font/otf",
	txt: "text/plain; charset=utf-8",
	md: "text/plain; charset=utf-8",
	csv: "text/csv; charset=utf-8",
	xml: "application/xml",
	webmanifest: "application/manifest+json",
	mp4: "video/mp4",
	webm: "video/webm",
	mp3: "audio/mpeg",
	wav: "audio/wav",
	pdf: "application/pdf"
};
var KNOWN = Object.fromEntries(Object.values(TYPES).map((t) => [t, true]));
var encoder = new TextEncoder();
/** Strict: one leading "./" is stripped; anything else that is not already canonical is rejected. */
function normalizePath(raw) {
	const p = raw.startsWith("./") ? raw.slice(2) : raw;
	if (p.length === 0 || p.startsWith("/") || p.includes("\\") || p.includes("\0")) return null;
	if (encoder.encode(p).length > 512) return null;
	const segs = p.split("/");
	if (segs.length > 32) return null;
	for (const s of segs) {
		if (s === "" || s === "." || s === "..") return null;
		if (encoder.encode(s).length > 255) return null;
	}
	return p;
}
function contentTypeFor(path) {
	const dot = path.lastIndexOf(".");
	if (dot < 0) return "application/octet-stream";
	return TYPES[path.slice(dot + 1).toLowerCase()] ?? "application/octet-stream";
}
function isKnownContentType(ct) {
	return ct !== void 0 && KNOWN[ct] === true;
}
function prefixFor(artifactId) {
	return `artifacts/${artifactId}/`;
}
function keyFor(artifactId, path) {
	return prefixFor(artifactId) + path;
}
function isZip(bytes) {
	return bytes.length >= 4 && bytes[0] === 80 && bytes[1] === 75 && bytes[2] === 3 && bytes[3] === 4;
}
var JUNK = /(^|\/)(__MACOSX\/|\.DS_Store$)/;
var MAX_FILE_BYTES = 15728640;
var MAX_TOTAL_BYTES = 52428800;
/** One R2 write per file, so this also bounds the work a single upload can ask for. */
var MAX_FILES = 1e3;
var BundleError = class extends Error {
	constructor(status, message) {
		super(message);
		this.status = status;
	}
};
/**
* Validates every entry and sizes the bundle before anything touches storage. The limits are
* enforced from each entry's declared size BEFORE it is inflated (fflate inflates into a buffer of
* exactly that size), so a zip bomb is refused without ever being decompressed.
*/
function parseBundle(bytes) {
	let raw;
	try {
		let count = 0;
		let declared = 0;
		raw = unzipSync(bytes, { filter(file) {
			if (file.name.endsWith("/") || file.originalSize === 0 || JUNK.test(file.name)) return false;
			if (++count > MAX_FILES) throw new BundleError(413, `bundle exceeds ${MAX_FILES} files`);
			if (file.originalSize > MAX_FILE_BYTES) throw new BundleError(413, `file exceeds 15 MB: ${file.name}`);
			declared += file.originalSize;
			if (declared > MAX_TOTAL_BYTES) throw new BundleError(413, "artifact would exceed 50 MB");
			return true;
		} });
	} catch (err) {
		if (err instanceof BundleError) return {
			ok: false,
			status: err.status,
			error: err.message
		};
		return {
			ok: false,
			status: 400,
			error: "invalid zip"
		};
	}
	const entries = [];
	let total = 0;
	for (const [name, data] of Object.entries(raw)) {
		if (name.endsWith("/") || data.length === 0 || JUNK.test(name)) continue;
		const path = normalizePath(name);
		if (path === null) return {
			ok: false,
			status: 400,
			error: `invalid path: ${name}`
		};
		if (data.length > 15728640) return {
			ok: false,
			status: 413,
			error: `file exceeds 15 MB: ${path}`
		};
		total += data.length;
		entries.push({
			path,
			bytes: data,
			contentType: contentTypeFor(path)
		});
	}
	if (total > 52428800) return {
		ok: false,
		status: 413,
		error: "artifact would exceed 50 MB"
	};
	if (!entries.some((e) => e.path === "index.html")) return {
		ok: false,
		status: 400,
		error: "bundle must contain index.html"
	};
	entries.sort((a, b) => a.path.localeCompare(b.path));
	return {
		ok: true,
		entries,
		total
	};
}

export { contentTypeFor, isKnownContentType, isZip, keyFor, normalizePath, parseBundle, prefixFor };
