import { Button } from '@astryxdesign/core/Button';
import { Center } from '@astryxdesign/core/Center';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { HStack } from '@astryxdesign/core/HStack';
import { Layout, LayoutContent, LayoutFooter } from '@astryxdesign/core/Layout';
import { List, ListItem } from '@astryxdesign/core/List';
import { Spinner } from '@astryxdesign/core/Spinner';
import type { KeyArtifact } from '../api/types';
import { displayTitle } from '../lib/format';
import { AsyncState } from '../ui/AsyncState';
import { useSharedKeyArtifacts } from './useSharedKeyArtifacts';

/** The affected artifacts, linked, for the artifacts dialog and the rotate / delete dialog. */
export function KeyArtifactList({ artifacts }: { artifacts: KeyArtifact[] }) {
	return (
		<List hasDividers density="compact">
			{artifacts.map((a) => (
				<ListItem
					key={a.id}
					label={displayTitle(a)}
					description={a.archived ? 'Archived' : undefined}
					href={a.archived ? '/admin/archive' : `/admin/d/${a.dir_id}/a/${a.id}`}
				/>
			))}
		</List>
	);
}

export function KeyArtifactsDialog({ keyId, name, onClose }: { keyId: string; name: string; onClose(): void }) {
	const { state, reload } = useSharedKeyArtifacts(keyId);
	return (
		<Dialog isOpen onOpenChange={(open) => !open && onClose()} purpose="info" width={480}>
			<Layout
				header={<DialogHeader title={`Artifacts using '${name}'`} onOpenChange={() => onClose()} />}
				content={
					<LayoutContent>
						<AsyncState
							state={state}
							onRetry={reload}
							errorTitle="Couldn't load the artifacts using this key"
							loading={
								<Center padding={4}>
									<Spinner size="md" aria-label="Loading artifacts" />
								</Center>
							}
						>
							{(artifacts) =>
								artifacts.length === 0 ? (
									<EmptyState
										isCompact
										title="No artifacts use this key yet"
										description="Pick it under Shared key in an artifact's sharing dialog."
									/>
								) : (
									<KeyArtifactList artifacts={artifacts} />
								)
							}
						</AsyncState>
					</LayoutContent>
				}
				footer={
					<LayoutFooter>
						<HStack gap={2} hAlign="end">
							<Button variant="secondary" label="Done" onClick={onClose} />
						</HStack>
					</LayoutFooter>
				}
			/>
		</Dialog>
	);
}
