import { useState } from 'react';
import { useAsync, type AsyncResult } from './useAsync';

/**
 * `useAsync` plus `refresh()`: refetch while the current data stays on screen (no return to the loading state).
 * `refresh` rejects when the fetch fails; the previous data stays. `deps` must be JSON-serialisable.
 */
export function useLiveAsync<T>(
	fn: () => Promise<T>,
	deps: unknown[],
): { state: AsyncResult<T>; reload(): void; refresh(): Promise<void> } {
	const { state, reload } = useAsync(fn, deps);
	const key = JSON.stringify(deps);
	const [fresh, setFresh] = useState<{ key: string; data: T } | null>(null);

	const refresh = async () => {
		const data = await fn();
		setFresh({ key, data });
	};

	const shown: AsyncResult<T> = fresh && fresh.key === key && state.status !== 'error' ? { status: 'ok', data: fresh.data } : state;
	return { state: shown, reload, refresh };
}
