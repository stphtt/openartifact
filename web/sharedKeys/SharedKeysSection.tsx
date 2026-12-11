import { Button } from '@astryxdesign/core/Button';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Link } from '@astryxdesign/core/Link';
import { List, ListItem } from '@astryxdesign/core/List';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { Text } from '@astryxdesign/core/Text';
import { Timestamp } from '@astryxdesign/core/Timestamp';
import { VStack } from '@astryxdesign/core/VStack';
import { KeyRound } from 'lucide-react';
import { useState } from 'react';
import { api } from '../api/client';
import type { SharedKey } from '../api/types';
import { useAppToast } from '../hooks/useAppToast';
import { useAsync } from '../hooks/useAsync';
import { plural, sqliteToIso } from '../lib/format';
import { AsyncState } from '../ui/AsyncState';
import type { MenuItem } from '../ui/menu';
import { SingleFieldDialog } from '../ui/SingleFieldDialog';
import { KeyArtifactsDialog } from './KeyArtifactsDialog';
import { NewSharedKeyDialog } from './NewSharedKeyDialog';
import { RotateOrDeleteKeyDialog } from './RotateOrDeleteKeyDialog';

type Dialog = null | { kind: 'new' } | { kind: 'rename' | 'rotate' | 'delete' | 'artifacts'; key: SharedKey };

export function SharedKeysSection() {
	const toast = useAppToast();
	const { state, reload } = useAsync(() => api.sharedKeys(), []);
	const [dialog, setDialog] = useState<Dialog>(null);
	const close = () => setDialog(null);

	const menu = (k: SharedKey): MenuItem[] => [
		{ label: 'Rename', onClick: () => setDialog({ kind: 'rename', key: k }) },
		{ label: 'Rotate', onClick: () => setDialog({ kind: 'rotate', key: k }) },
		{ type: 'divider' },
		{ label: 'Delete', variant: 'destructive', onClick: () => setDialog({ kind: 'delete', key: k }) },
	];

	return (
		<VStack gap={3}>
			<HStack hAlign="between" vAlign="start" gap={3}>
				<VStack gap={1}>
					<Heading level={2}>Shared keys</Heading>
					<Text type="supporting">
						A named password you can reuse across many artifacts. Rotate it once and every artifact using it updates. Shared across your
						artifacts, not with other users.
					</Text>
				</VStack>
				<Button variant="primary" size="sm" label="New shared key" style={{ flexShrink: 0 }} onClick={() => setDialog({ kind: 'new' })} />
			</HStack>
			<AsyncState
				state={state}
				onRetry={reload}
				errorTitle="Couldn't load your shared keys"
				loading={
					<VStack gap={2}>
						<Skeleton height="2.75rem" />
						<Skeleton height="2.75rem" />
					</VStack>
				}
			>
				{(keys) =>
					keys.length === 0 ? (
						<EmptyState
							isCompact
							icon={<KeyRound size="1.5rem" />}
							title="No shared keys yet"
							description="Protect several artifacts with one password and rotate it from here."
						/>
					) : (
						<List hasDividers density="compact">
							{keys.map((k) => (
								<ListItem
									key={k.id}
									label={k.name}
									description={
										<>
											<Link onClick={() => setDialog({ kind: 'artifacts', key: k })}>{plural(k.artifact_count, 'artifact')}</Link>
											{' · rotated '}
											<Timestamp value={sqliteToIso(k.updated_at)} format="date" />
										</>
									}
									endContent={<MoreMenu size="sm" label={`Actions for ${k.name}`} alignment="end" items={menu(k)} />}
								/>
							))}
						</List>
					)
				}
			</AsyncState>
			{dialog?.kind === 'new' ? <NewSharedKeyDialog onCreated={reload} onClose={close} /> : null}
			{dialog?.kind === 'rename' ? (
				<SingleFieldDialog
					title="Rename shared key"
					label="Name"
					initial={dialog.key.name}
					submitLabel="Rename"
					onSubmit={async (name) => {
						await api.updateSharedKey(dialog.key.id, { name });
						toast.info('Shared key renamed');
						reload();
					}}
					onClose={close}
				/>
			) : null}
			{dialog?.kind === 'artifacts' ? <KeyArtifactsDialog keyId={dialog.key.id} name={dialog.key.name} onClose={close} /> : null}
			{dialog?.kind === 'rotate' || dialog?.kind === 'delete' ? (
				<RotateOrDeleteKeyDialog change={dialog.kind} keyId={dialog.key.id} name={dialog.key.name} onDone={reload} onClose={close} />
			) : null}
		</VStack>
	);
}
