/**
* Default PBKDF2-SHA256 work factor. Current guidance (OWASP) is 600,000; this stays at the value
* the deployed Worker has always used because the cost is paid on the Worker's CPU budget, which
* depends on the plan. Raise it with the PBKDF2_ITERATIONS var once you have confirmed a login
* still fits: hashes record their own iteration count, and a successful login transparently
* re-hashes a password stored with fewer iterations than the configured value.
*/
var DEFAULT_ITERATIONS = 1e5;
var MAX_ITERATIONS = 2e6;
function passwordIterations(env) {
	const n = Number(env?.PBKDF2_ITERATIONS);
	return Number.isInteger(n) && n >= DEFAULT_ITERATIONS && n <= MAX_ITERATIONS ? n : DEFAULT_ITERATIONS;
}
/** Iteration count recorded in a stored hash, or 0 if it is not one of ours. */
function hashIterations(stored) {
	const parts = stored.split("$");
	const n = parts.length === 4 && parts[0] === "pbkdf2" ? parseInt(parts[1], 10) : 0;
	return Number.isFinite(n) ? n : 0;
}
var enc = new TextEncoder();
function b64(bytes) {
	const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
	let s = "";
	for (const b of arr) s += String.fromCharCode(b);
	return btoa(s);
}
function b64url(bytes) {
	return b64(bytes).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}
function unb64(s) {
	const bin = atob(s);
	const arr = new Uint8Array(bin.length);
	for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
	return arr;
}
async function pbkdf2(pw, salt, iterations) {
	const key = await crypto.subtle.importKey("raw", enc.encode(pw), "PBKDF2", false, ["deriveBits"]);
	return crypto.subtle.deriveBits({
		name: "PBKDF2",
		hash: "SHA-256",
		salt,
		iterations
	}, key, 256);
}
/** Returns "pbkdf2$<iterations>$<saltB64>$<hashB64>". */
async function hashPassword(pw, iterations = DEFAULT_ITERATIONS) {
	const salt = /* @__PURE__ */ new Uint8Array(16);
	crypto.getRandomValues(salt);
	const hash = await pbkdf2(pw, salt, iterations);
	return `pbkdf2$${iterations}$${b64(salt)}$${b64(hash)}`;
}
async function verifyPassword(pw, stored) {
	const parts = stored.split("$");
	if (parts.length !== 4 || parts[0] !== "pbkdf2") return false;
	const iterations = parseInt(parts[1], 10);
	if (!Number.isFinite(iterations) || iterations < 1 || iterations > MAX_ITERATIONS) return false;
	try {
		const hash = await pbkdf2(pw, unb64(parts[2]), iterations);
		return timingSafeEqual(new Uint8Array(hash), unb64(parts[3]));
	} catch {
		return false;
	}
}
function timingSafeEqual(a, b) {
	if (a.length !== b.length) return false;
	let diff = 0;
	for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
	return diff === 0;
}
async function hmac(value, secret) {
	const key = await crypto.subtle.importKey("raw", enc.encode(secret), {
		name: "HMAC",
		hash: "SHA-256"
	}, false, ["sign"]);
	return crypto.subtle.sign("HMAC", key, enc.encode(value));
}
/** Returns "<value>.<hmacB64url>". */
async function sign(value, secret) {
	return `${value}.${b64url(await hmac(value, secret))}`;
}
/** Returns the original value, or null if the signature is invalid. */
async function unsign(signed, secret) {
	const i = signed.lastIndexOf(".");
	if (i < 0) return null;
	const value = signed.slice(0, i);
	const mac = signed.slice(i + 1);
	const expected = b64url(await hmac(value, secret));
	return timingSafeEqual(enc.encode(mac), enc.encode(expected)) ? value : null;
}
async function sha256Hex(s) {
	const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(s)));
	let out = "";
	for (const b of hash) out += b.toString(16).padStart(2, "0");
	return out;
}

export { hashIterations, hashPassword, passwordIterations, sha256Hex, sign, unsign, verifyPassword };
