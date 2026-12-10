var ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
/** Largest multiple of 58 that fits in a byte; bytes at or above it are redrawn so every character is equally likely. */
var UNBIASED_LIMIT = 232;
/** 16-char base58 random id (~93.7 bits of entropy). */
function newId() {
	let out = "";
	while (out.length < 16) {
		const bytes = /* @__PURE__ */ new Uint8Array(24);
		crypto.getRandomValues(bytes);
		for (const b of bytes) {
			if (b >= UNBIASED_LIMIT) continue;
			out += ALPHABET[b % 58];
			if (out.length === 16) break;
		}
	}
	return out;
}

export { newId };
