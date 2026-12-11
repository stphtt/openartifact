const WORKER_PREFIXES = ['/a/', '/raw/', '/preview/', '/api/'];

/** Returns a same-origin path (with query and hash) or null. */
export function safeNext(value: string | null | undefined, origin: string = window.location.origin): string | null {
	if (!value || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return null;
	try {
		const u = new URL(value, origin);
		if (u.origin !== new URL(origin).origin) return null;
		return u.pathname + u.search + u.hash;
	} catch {
		return null;
	}
}

/** Paths served by the Worker, not the SPA. */
export function isWorkerPath(path: string): boolean {
	return WORKER_PREFIXES.some((p) => path.startsWith(p));
}
