import { canCreateSubDir } from '../lib/tree';
import type { Dir } from '../lib/types';
import type { MenuItem } from '../ui/menu';

export type DirDialogState = { kind: 'create'; parent: Dir } | { kind: 'rename' | 'move' | 'delete'; dir: Dir } | null;

export const MAX_DEPTH_REASON = 'Max depth is 5';

function newSubDir(dir: Dir, depth: number, open: (s: DirDialogState) => void): MenuItem {
	const ok = canCreateSubDir(depth);
	return {
		label: 'New sub-dir',
		isDisabled: !ok,
		description: ok ? undefined : MAX_DEPTH_REASON,
		onClick: () => open({ kind: 'create', parent: dir }),
	};
}

function editItems(dir: Dir, open: (s: DirDialogState) => void): MenuItem[] {
	if (dir.is_home) return [];
	return [
		{ label: 'Rename', onClick: () => open({ kind: 'rename', dir }) },
		{ label: 'Move to…', onClick: () => open({ kind: 'move', dir }) },
	];
}

/** The menu shared by sidebar rows, the context menu, sub-dir rows and mobile dir rows. `depth` is the dir's own depth (Home is 1). */
export function dirMenuItems(dir: Dir, depth: number, open: (s: DirDialogState) => void): MenuItem[] {
	const items = [newSubDir(dir, depth, open), ...editItems(dir, open)];
	if (!dir.is_home)
		items.push({ type: 'divider' }, { label: 'Delete', variant: 'destructive', onClick: () => open({ kind: 'delete', dir }) });
	return items;
}

/** The dir page's header menu: the shared items plus `Nerd stats`, and `Delete dir` last. */
export function dirPageMenuItems(dir: Dir, depth: number, open: (s: DirDialogState) => void, onNerdStats: () => void): MenuItem[] {
	const items = [newSubDir(dir, depth, open), ...editItems(dir, open), { label: 'Nerd stats', onClick: onNerdStats }];
	if (!dir.is_home)
		items.push({ type: 'divider' }, { label: 'Delete dir', variant: 'destructive', onClick: () => open({ kind: 'delete', dir }) });
	return items;
}
