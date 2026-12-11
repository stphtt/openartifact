/** Why a loader runs, as TanStack Router passes it: `stay` is a reload of a route that is already on screen. */
export type LoadCause = 'preload' | 'enter' | 'stay';

export type LastGood = {
	/**
	 * Runs `fn` for the route `slot` showing data `key`. If it fails while reloading that same `key` (cause `stay`) with an error
	 * `isTransient` accepts, it returns the last good data instead and records the error for `takeError`. Otherwise the error is thrown,
	 * so a first load (or a load for another key) still reaches the route's error view.
	 */
	load<T>(slot: string, key: string, cause: LoadCause, fn: () => Promise<T>): Promise<T>;
	/** The first error swallowed since the last call, or null. Clears it, so each error is reported once. */
	takeError(): unknown;
};

export function createLastGood(isTransient: (e: unknown) => boolean): LastGood {
	// One entry per slot: only the data currently on screen can be kept, which also bounds memory.
	const last = new Map<string, { key: string; value: unknown }>();
	let error: { e: unknown } | null = null;
	return {
		async load<T>(slot: string, key: string, cause: LoadCause, fn: () => Promise<T>): Promise<T> {
			try {
				const value = await fn();
				last.set(slot, { key, value });
				return value;
			} catch (e) {
				const kept = last.get(slot);
				if (cause === 'stay' && kept?.key === key && isTransient(e)) {
					error ??= { e };
					return kept.value as T;
				}
				// The error view replaces this slot's data, so a retry from it must not fall back to stale data.
				last.delete(slot);
				throw e;
			}
		},
		takeError() {
			const e = error;
			error = null;
			return e ? e.e : null;
		},
	};
}
