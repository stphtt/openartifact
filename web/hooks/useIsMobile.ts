import { useSyncExternalStore } from 'react';
import { MOBILE_QUERY } from '../lib/constants';

function subscribe(cb: () => void): () => void {
	const mq = window.matchMedia(MOBILE_QUERY);
	mq.addEventListener('change', cb);
	return () => mq.removeEventListener('change', cb);
}

export function useIsMobile(): boolean {
	return useSyncExternalStore(
		subscribe,
		() => window.matchMedia(MOBILE_QUERY).matches,
		() => false,
	);
}
