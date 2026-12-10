/** A user-supplied label: a non-blank string of bounded length. */
function isName(v, max = 200) {
	return typeof v === "string" && v.trim().length > 0 && v.length <= max;
}
/** Account passwords: at least 8 characters, bounded so hashing cost cannot be abused. */
function isPassword(v) {
	return typeof v === "string" && v.length >= 8 && v.length <= 1024;
}
/** Artifact/shared-key passwords: any non-empty string, bounded. */
function isSecret(v) {
	return typeof v === "string" && v.length > 0 && v.length <= 1024;
}

export { isName, isPassword, isSecret };
