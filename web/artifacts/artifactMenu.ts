import type { ArtifactRow } from '../api/types';
import type { MenuItem } from '../ui/menu';

export type ListArtifact = ArtifactRow & { dir_id: string; dir_name?: string };
export type ArtifactDialogState = {
	kind: 'share' | 'rename' | 'move' | 'replace' | 'stats' | 'archive' | 'delete';
	artifact: ListArtifact;
} | null;
export type ArtifactMenuId = 'sharing' | 'copy' | 'open' | 'rename' | 'move' | 'replace' | 'stats' | 'archive' | 'delete';

/** The artifact menu in its fixed order; call sites drop entries with `omit` (the table drops `copy`, the artifact page `sharing`). */
export function artifactMenuItems(
	a: ListArtifact,
	open: (s: ArtifactDialogState) => void,
	copy: (a: ListArtifact) => void,
	omit: ArtifactMenuId[] = [],
): MenuItem[] {
	const entries: { id: ArtifactMenuId | 'divider'; item: MenuItem }[] = [
		{ id: 'sharing', item: { label: 'Sharing…', onClick: () => open({ kind: 'share', artifact: a }) } },
		{ id: 'copy', item: { label: 'Copy link', onClick: () => copy(a) } },
		{ id: 'open', item: { label: 'Open public view', onClick: () => void window.open(`/a/${a.id}`, '_blank', 'noopener') } },
		{ id: 'divider', item: { type: 'divider' } },
		{ id: 'rename', item: { label: 'Rename', onClick: () => open({ kind: 'rename', artifact: a }) } },
		{ id: 'move', item: { label: 'Move to…', onClick: () => open({ kind: 'move', artifact: a }) } },
		{ id: 'replace', item: { label: 'Replace content', onClick: () => open({ kind: 'replace', artifact: a }) } },
		{ id: 'stats', item: { label: 'Nerd stats', onClick: () => open({ kind: 'stats', artifact: a }) } },
		{ id: 'divider', item: { type: 'divider' } },
		{ id: 'archive', item: { label: 'Archive…', onClick: () => open({ kind: 'archive', artifact: a }) } },
		{ id: 'delete', item: { label: 'Delete', variant: 'destructive', onClick: () => open({ kind: 'delete', artifact: a }) } },
	];
	const kept = entries.filter((e) => e.id === 'divider' || !omit.includes(e.id));
	// Drop dividers that would lead, trail or double up once items are omitted.
	return kept.filter((e, i) => e.id !== 'divider' || (i > 0 && i < kept.length - 1 && kept[i - 1].id !== 'divider')).map((e) => e.item);
}
