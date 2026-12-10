import { env } from "cloudflare:test";
import { strToU8, zipSync } from "fflate";
import app from "../src/index.js";
import { hashPassword, sign } from "../src/crypto.js";
import { newId } from "../src/ids.js";

let ipCounter = 0;
/** A fresh client address per call, so the auth rate limit (keyed by IP) never trips between tests. */
export function freshIp() {
	ipCounter += 1;
	return `10.0.${Math.floor(ipCounter / 250)}.${ipCounter % 250 + 1}`;
}

/** Sends one request to the Worker. `as` is a session cookie string or `{ token }`. */
export function call(path, { as, method = "GET", json, body, headers = {} } = {}) {
	const h = { accept: "application/json", ...headers };
	if (typeof as === "string") h.cookie = as;
	else if (as?.token) h.authorization = `Bearer ${as.token}`;
	if (json !== undefined) {
		h["content-type"] = "application/json";
		body = JSON.stringify(json);
	}
	return app.request(path, { method, headers: h, body }, env);
}

/** "name=value" of the first cookie a response sets, ready to send back. */
export function cookieFrom(res) {
	const raw = res.headers.get("set-cookie");
	return raw ? raw.split(";")[0] : null;
}

export const PASSWORD = "correct horse battery";

/** Creates an account directly in D1 (with its Home dir) and returns it signed in. */
export async function makeUser({ admin = false } = {}) {
	const username = `user_${newId()}`;
	const { id } = await env.DB.prepare("INSERT INTO users (username, password_hash, is_admin) VALUES (?, ?, ?) RETURNING id").bind(username, await hashPassword(PASSWORD), admin ? 1 : 0).first();
	const homeId = newId();
	await env.DB.prepare("INSERT INTO dirs (id, user_id, name, parent_id, is_home) VALUES (?, ?, 'Home', NULL, 1)").bind(homeId, id).run();
	const cookie = await login(username);
	return { id, username, homeId, cookie };
}

export async function login(username, password = PASSWORD) {
	const res = await call("/api/login", { method: "POST", json: { username, password }, headers: { "cf-connecting-ip": freshIp() } });
	if (res.status !== 200) throw new Error(`login failed: ${res.status}`);
	return cookieFrom(res);
}

/** Uploads an artifact (HTML string or zip bytes) and returns its id. */
export async function upload(as, body = "<h1>hello</h1>", query = "") {
	const res = await call(`/api/artifacts${query}`, { as, method: "POST", body });
	if (res.status !== 201) throw new Error(`upload failed: ${res.status} ${await res.text()}`);
	return (await res.json()).id;
}

export function zip(files) {
	return zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, typeof v === "string" ? strToU8(v) : v])));
}

export function previewToken(artifactId, expiresAt) {
	return sign(`${artifactId}:${expiresAt}`, env.SECRET);
}
