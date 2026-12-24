/**
 * The #section part of an artifact link, shared between this page and the sandboxed preview frame.
 * The frame is cross-origin, so an artifact reports its own fragment with
 * postMessage({ type: 'openartifact:hash', hash: '#id' }). That message is untrusted: only a plain
 * fragment is accepted. src/frame.js carries the share page's copy of this rule.
 */
const FRAGMENT = /^#[A-Za-z0-9._~%!$&'()*+,;=:@/?-]{1,200}$/;

/** `hash` if it is a plain fragment, otherwise ''. */
export function sectionHash(hash: unknown): string {
	return typeof hash === 'string' && FRAGMENT.test(hash) ? hash : '';
}

/** The fragment an artifact's message reports, or '' when the message is not one of ours. */
export function hashFromMessage(data: unknown): string {
	if (typeof data !== 'object' || data === null) return '';
	const { type, hash } = data as { type?: unknown; hash?: unknown };
	return type === 'openartifact:hash' ? sectionHash(hash) : '';
}
