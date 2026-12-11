import { api } from '../api/client';
import { dirMoveTarget } from '../lib/tree';
import type { Dir } from '../lib/types';
import { DeleteDirDialog } from './DeleteDirDialog';
import type { DirDialogState } from './dirMenu';
import { MoveDialog } from './MoveDialog';
import { NameDialog } from './NameDialog';

export type { DirDialogState } from './dirMenu';

/** Renders whichever dir dialog `state` names (nothing for null). The owner supplies what happens after a change. */
export function DirDialogs({
	state,
	dirs,
	onClose,
	onChanged,
	onDeleted,
}: {
	state: DirDialogState;
	dirs: Dir[];
	onClose(): void;
	onChanged(created?: { id: string; name: string }): void | Promise<void>;
	onDeleted(dir: Dir): void | Promise<void>;
}) {
	if (!state) return <></>;
	switch (state.kind) {
		case 'create':
			return (
				<NameDialog
					title={`New sub-dir in “${state.parent.name}”`}
					submitLabel="Create"
					onClose={onClose}
					onSubmit={async (name) => {
						const created = await api.createDir({ name, parent_id: state.parent.id });
						await onChanged({ id: created.id, name: created.name });
					}}
				/>
			);
		case 'rename':
			return (
				<NameDialog
					title="Rename dir"
					initial={state.dir.name}
					submitLabel="Save"
					onClose={onClose}
					onSubmit={async (name) => {
						await api.updateDir(state.dir.id, { name });
						await onChanged();
					}}
				/>
			);
		case 'move':
			return (
				<MoveDialog
					title="Move dir"
					subtitle={state.dir.name}
					dirs={dirs}
					targetState={(target) => dirMoveTarget(dirs, state.dir.id, target.id)}
					onClose={onClose}
					onMove={async (targetId) => {
						await api.updateDir(state.dir.id, { parent_id: targetId });
						await onChanged();
					}}
				/>
			);
		case 'delete':
			return <DeleteDirDialog dir={state.dir} onClose={onClose} onDeleted={async (dir) => void (await onDeleted(dir))} />;
	}
}
