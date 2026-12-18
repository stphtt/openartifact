import { Link } from '@astryxdesign/core/Link';
import { Text } from '@astryxdesign/core/Text';
import { api } from '../api/client';
import { NerdStatsDialog } from '../dirs/NerdStatsDialog';
import { MoveDialog } from '../dirs/MoveDialog';
import { useAppToast } from '../hooks/useAppToast';
import { displayTitle } from '../lib/format';
import type { Dir } from '../lib/types';
import { SingleFieldDialog } from '../ui/SingleFieldDialog';
import type { ArtifactDialogState } from './artifactMenu';
import { ArchiveActionDialog } from './ArchiveActionDialog';
import { DeleteArtifactDialog } from './DeleteArtifactDialog';
import { ReplaceDialog } from './ReplaceDialog';
import { SharingDialog } from './SharingDialog';

export type { ArtifactDialogState } from './artifactMenu';

/** Renders whichever artifact dialog `state` names (nothing for null). The owner supplies what happens after a change (reload the list). */
export function ArtifactDialogs({
	state,
	dirs,
	onClose,
	onChanged,
	onDeleted,
}: {
	state: ArtifactDialogState;
	dirs: Dir[];
	onClose(): void;
	onChanged(moved?: { dir_id: string }): void | Promise<void>;
	onDeleted(): void | Promise<void>;
}) {
	const toast = useAppToast();
	if (!state) return <></>;
	const a = state.artifact;
	switch (state.kind) {
		case 'share':
			return <SharingDialog artifactId={a.id} title={displayTitle(a)} onChanged={onChanged} onClose={onClose} />;
		case 'rename':
			return (
				<SingleFieldDialog
					title="Rename artifact"
					label="Title"
					initial={a.title}
					submitLabel="Save"
					onClose={onClose}
					onSubmit={async (title) => {
						await api.updateArtifact(a.id, { title });
						toast.info('Renamed');
						await onChanged();
					}}
				/>
			);
		case 'move':
			return (
				<MoveDialog
					title="Move artifact"
					subtitle={displayTitle(a)}
					dirs={dirs}
					targetState={(target) => (target.id === a.dir_id ? { ok: false, reason: 'Already here' } : { ok: true })}
					onClose={onClose}
					onMove={async (dirId) => {
						await api.updateArtifact(a.id, { dir_id: dirId });
						toast.info('Moved');
						await onChanged({ dir_id: dirId });
					}}
				/>
			);
		case 'replace':
			return (
				<ReplaceDialog
					artifact={a}
					onClose={onClose}
					onReplaced={async () => {
						toast.info('Content replaced — same link');
						await onChanged();
					}}
				/>
			);
		case 'stats':
			return <NerdStatsDialog dirId={a.dir_id} highlightId={a.id} onClose={onClose} />;
		case 'archive':
			return (
				<ArchiveActionDialog
					title={`Archive “${displayTitle(a)}”?`}
					action="Archive"
					onClose={onClose}
					onConfirm={async () => {
						await api.archiveArtifact(a.id);
						return async () => {
							await onDeleted();
							toast.info('Artifact archived', <Link href="/admin/archive">View Archive</Link>);
						};
					}}
				>
					<Text>This artifact will leave its folder and Recent. Its links will stop working until you restore it from Archive.</Text>
				</ArchiveActionDialog>
			);
		case 'delete':
			return (
				<DeleteArtifactDialog
					artifact={a}
					onClose={onClose}
					onDeleted={async () => {
						toast.info('Deleted');
						await onDeleted();
					}}
				/>
			);
	}
}
