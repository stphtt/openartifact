import { useToast } from '@astryxdesign/core/Toast';
import { useMemo, type ReactNode } from 'react';

export function useAppToast(): { info(body: string, endContent?: ReactNode): void; error(body: string): void } {
	const show = useToast();
	return useMemo(
		() => ({
			info: (body: string, endContent?: ReactNode) => void show({ body, endContent, type: 'info' }),
			error: (body: string) => void show({ body, type: 'error' }),
		}),
		[show],
	);
}
