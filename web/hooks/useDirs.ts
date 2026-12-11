import { getRouteApi, useRouter } from '@tanstack/react-router';
import { useCallback } from 'react';
import { api, errorMessage } from '../api/client';
import { getSession } from '../api/session';
import type { Dir } from '../lib/types';
import { useAppToast } from './useAppToast';

const adminRoute = getRouteApi('/admin');

let lastGood: { userId: number | undefined; dirs: Dir[] } | null = null;
let refreshError: unknown = null;

/**
 * The /admin loader. A failed reload keeps the last good list (so the page stays on screen) and records the
 * error for `useRefresh` to toast. Only a failed first load throws, which shows the route's error view.
 */
export async function loadDirs(): Promise<Dir[]> {
	const userId = getSession()?.id;
	try {
		const dirs = await api.dirs();
		lastGood = { userId, dirs };
		refreshError = null;
		return dirs;
	} catch (e) {
		if (lastGood && lastGood.userId === userId) {
			refreshError = e;
			return lastGood.dirs;
		}
		throw e;
	}
}

export function useDirs(): Dir[] {
	return adminRoute.useLoaderData();
}

/** Reloads the dir list. On failure the current data stays and an error toast is shown. */
export function useRefresh(): () => Promise<void> {
	const router = useRouter();
	const toast = useAppToast();
	return useCallback(async () => {
		refreshError = null;
		await router.invalidate();
		if (refreshError !== null) {
			const message = errorMessage(refreshError);
			refreshError = null;
			toast.error(message);
		}
	}, [router, toast]);
}
