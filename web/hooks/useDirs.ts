import { getRouteApi, useRouter } from '@tanstack/react-router';
import { useCallback } from 'react';
import { ApiError, api, errorMessage } from '../api/client';
import { getSession } from '../api/session';
import { createLastGood, type LoadCause } from '../lib/lastGood';
import type { Dir } from '../lib/types';
import { useAppToast } from './useAppToast';

const adminRoute = getRouteApi('/admin');

// A network failure or a server error is worth riding out; a 4xx (gone, signed out, forbidden) is an answer and must reach the route.
const reloads = createLastGood((e) => !(e instanceof ApiError && e.status < 500));

/**
 * Wraps an admin page loader so a failed reload keeps the page's data on screen and records the error for `useRefresh` to toast.
 * `slot` names the route; `params` are the route params the data depends on. The session user id is part of the key, so one user
 * never gets another's data. A failed first load still throws, which shows the route's error view.
 */
export function keepOnReload<T>(slot: string, params: Record<string, string>, cause: LoadCause, fn: () => Promise<T>): Promise<T> {
	return reloads.load(slot, JSON.stringify([getSession()?.id ?? null, params]), cause, fn);
}

/** The /admin loader. */
export function loadDirs({ cause }: { cause: LoadCause }): Promise<Dir[]> {
	return keepOnReload('dirs', {}, cause, () => api.dirs());
}

export function useDirs(): Dir[] {
	return adminRoute.useLoaderData();
}

/** Reloads the dir list and the page's data. On failure the current data stays and one error toast is shown. */
export function useRefresh(): () => Promise<void> {
	const router = useRouter();
	const toast = useAppToast();
	return useCallback(async () => {
		reloads.takeError();
		await router.invalidate();
		const error = reloads.takeError();
		if (error !== null) toast.error(errorMessage(error));
	}, [router, toast]);
}
