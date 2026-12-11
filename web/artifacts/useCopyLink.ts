import { useCallback } from 'react';
import { useAppToast } from '../hooks/useAppToast';
import type { Visibility } from '../lib/types';
import { copiedMessage } from '../lib/visibility';

/** Copies an artifact's public link and toasts the result (a private artifact's link is flagged as such). */
export function useCopyLink(): (a: { id: string; visibility: Visibility }) => Promise<void> {
	const toast = useAppToast();
	return useCallback(
		async (a) => {
			try {
				await navigator.clipboard.writeText(`${location.origin}/a/${a.id}`);
			} catch {
				toast.error("Couldn't copy");
				return;
			}
			toast.info(copiedMessage(a.visibility));
		},
		[toast],
	);
}
