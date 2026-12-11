import { useRouter, useRouterState } from '@tanstack/react-router';
import { useAppToast } from '../hooks/useAppToast';
import { useRefresh } from '../hooks/useDirs';
import { descendantIds } from '../lib/tree';
import type { Dir } from '../lib/types';

const DIR_PATH = /^\/admin\/d\/([^/]+)/;

/** What happens after a dir dialog succeeds: toast, reload the dir list, and move the user where the change sends them. */
export function useDirActions(dirs: Dir[]): {
	onChanged(created?: { id: string; name: string }): Promise<void>;
	onDeleted(dir: Dir): Promise<void>;
} {
	const router = useRouter();
	const toast = useAppToast();
	const refresh = useRefresh();
	const pathname = useRouterState({ select: (s) => s.location.pathname });
	const currentDirId = DIR_PATH.exec(pathname)?.[1] ?? null;

	return {
		async onChanged(created) {
			toast.info(created ? `Created “${created.name}”` : 'Dir updated');
			await refresh();
			if (created) await router.navigate({ to: '/admin/d/$dirId', params: { dirId: created.id } });
		},
		async onDeleted(dir) {
			toast.info(`Deleted “${dir.name}”`);
			// Leave the deleted dir before the reload, so its page never refetches into a 404. `dirs` is the pre-refresh list.
			const inside = currentDirId !== null && (currentDirId === dir.id || descendantIds(dirs, dir.id).has(currentDirId));
			if (inside && dir.parent_id) await router.navigate({ to: '/admin/d/$dirId', params: { dirId: dir.parent_id }, replace: true });
			await refresh();
		},
	};
}
