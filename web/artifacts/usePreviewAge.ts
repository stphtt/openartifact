import { useEffect, useState } from 'react';
import { PREVIEW_TTL_MS } from '../lib/constants';

/** True once a preview URL fetched at `fetchedAt` (ms) is as old as the server's token lifetime. Re-checks on a timer and when the tab becomes visible. */
export function usePreviewAge(fetchedAt: number): boolean {
	const [now, setNow] = useState(() => Date.now());

	useEffect(() => {
		const check = () => setNow(Date.now());
		check();
		// A background tab can throttle the timer, so also look again when it comes back.
		const timer = setTimeout(check, Math.max(0, fetchedAt + PREVIEW_TTL_MS - Date.now()));
		document.addEventListener('visibilitychange', check);
		return () => {
			clearTimeout(timer);
			document.removeEventListener('visibilitychange', check);
		};
	}, [fetchedAt]);

	return now - fetchedAt >= PREVIEW_TTL_MS;
}
