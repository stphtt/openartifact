import { useToast } from '@astryxdesign/core/Toast';
import { useMemo } from 'react';

export function useAppToast(): { info(body: string): void; error(body: string): void } {
	const show = useToast();
	return useMemo(
		() => ({
			info: (body: string) => void show({ body, type: 'info' }),
			error: (body: string) => void show({ body, type: 'error' }),
		}),
		[show],
	);
}
