import { Banner } from '@astryxdesign/core/Banner';
import { ScrollableArea } from '@astryxdesign/core/ScrollableArea';
import { TreeList, type TreeListItemData } from '@astryxdesign/core/TreeList';
import { Folder, House } from 'lucide-react';
import { useMemo, useState } from 'react';
import { errorMessage } from '../api/client';
import { buildTree, type DirNode, type MoveTargetState } from '../lib/tree';
import type { Dir } from '../lib/types';
import { FormDialog } from '../ui/FormDialog';

export function MoveDialog({
	title,
	subtitle,
	dirs,
	targetState,
	onMove,
	onClose,
}: {
	title: string;
	subtitle: string;
	dirs: Dir[];
	targetState(target: Dir): MoveTargetState;
	onMove(targetId: string): Promise<void>;
	onClose(): void;
}) {
	const [selected, setSelected] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);
	const hasTarget = dirs.some((d) => targetState(d).ok);

	const items = useMemo(() => {
		// ARIA applies `aria-disabled` to everything inside the item, and the tree nests children in their parent's <li>.
		// So a refused node that holds an allowed one must not be marked disabled (the allowed child would read as disabled
		// too); its reason stays visible as the description and clicking it does nothing.
		const hasAllowed = (n: DirNode): boolean => n.children.some((c) => targetState(c).ok || hasAllowed(c));
		const toItem = (n: DirNode): TreeListItemData => {
			const state = targetState(n);
			return {
				id: n.id,
				label: n.name,
				startContent: n.is_home ? <House size="1em" /> : <Folder size="1em" />,
				description: state.ok ? undefined : state.reason,
				isDisabled: !state.ok && !hasAllowed(n),
				isSelected: n.id === selected,
				isExpanded: true,
				onClick: state.ok ? () => setSelected(n.id) : undefined,
				children: n.children.length > 0 ? n.children.map(toItem) : undefined,
			};
		};
		return buildTree(dirs).map(toItem);
		// `targetState` closes over the same `dirs`; the caller builds it fresh each render.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [dirs, selected]);

	const submit = async () => {
		if (selected === null || busy) return;
		setBusy(true);
		setError(null);
		try {
			await onMove(selected);
		} catch (e) {
			setError(errorMessage(e));
			setBusy(false);
			return;
		}
		onClose();
	};

	return (
		<FormDialog
			title={title}
			subtitle={subtitle}
			error={error}
			submitLabel="Move"
			canSubmit={selected !== null}
			busy={busy}
			onSubmit={() => void submit()}
			onClose={onClose}
		>
			{hasTarget ? null : (
				<Banner status="info" title="No other dir to move this into" description="Create another dir first, then move it there." />
			)}
			<ScrollableArea label="Destination dirs" height="20rem">
				<TreeList density="compact" header="Destination" items={items} />
			</ScrollableArea>
		</FormDialog>
	);
}
