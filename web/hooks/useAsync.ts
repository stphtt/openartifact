import { useCallback, useEffect, useState } from 'react';
import { errorMessage } from '../api/client';

export type AsyncResult<T> = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ok'; data: T };

/**
 * Runs `fn` on mount and whenever `deps` change (they must be JSON-serialisable: ids, strings, numbers).
 * `reload()` runs it again and returns to the loading state.
 */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]): { state: AsyncResult<T>; reload(): void } {
	const [run, setRun] = useState(0);
	const key = JSON.stringify([run, ...deps]);
	// A result only counts for the key it was fetched under, so a new key reads as loading with no setState in the effect.
	const [settled, setSettled] = useState<{ key: string; result: AsyncResult<T> } | null>(null);

	useEffect(() => {
		let live = true;
		fn().then(
			(data) => live && setSettled({ key, result: { status: 'ok', data } }),
			(e: unknown) => live && setSettled({ key, result: { status: 'error', message: errorMessage(e) } }),
		);
		return () => {
			live = false;
		};
		// `fn` is intentionally not a dependency: `deps` describe what it closes over.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [key]);

	const reload = useCallback(() => setRun((n) => n + 1), []);

	const state: AsyncResult<T> = settled && settled.key === key ? settled.result : { status: 'loading' };
	return { state, reload };
}
