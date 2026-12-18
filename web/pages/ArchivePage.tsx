import { Button } from '@astryxdesign/core/Button';
import { Center } from '@astryxdesign/core/Center';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Layout, LayoutContent, LayoutHeader } from '@astryxdesign/core/Layout';
import { Link } from '@astryxdesign/core/Link';
import { List, ListItem } from '@astryxdesign/core/List';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { pixel, proportional, Table, type TableColumn } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { Timestamp } from '@astryxdesign/core/Timestamp';
import { VStack } from '@astryxdesign/core/VStack';
import { getRouteApi } from '@tanstack/react-router';
import { useRef, useState } from 'react';
import { api } from '../api/client';
import type { ArchivedArtifact } from '../api/types';
import { ArchiveActionDialog } from '../artifacts/ArchiveActionDialog';
import { useAppToast } from '../hooks/useAppToast';
import { useRefresh } from '../hooks/useDirs';
import { useIsMobile } from '../hooks/useIsMobile';
import { usePageTitle } from '../hooks/usePageTitle';
import { displayTitle, sqliteToIso } from '../lib/format';
import { visibilityText } from '../lib/visibility';

const route = getRouteApi('/admin/archive');

type Action = { kind: 'Restore' | 'Delete'; artifact: ArchivedArtifact };

function RestoreAccess({ artifact }: { artifact: ArchivedArtifact }) {
	if (artifact.visibility === 'public') return <Text>Anyone with the original link will be able to open it again.</Text>;
	if (artifact.shared_key) return <Text>The original link will work again with the “{artifact.shared_key.name}” shared key.</Text>;
	if (artifact.visibility === 'password') return <Text>The original link will work again with its password.</Text>;
	return <Text>Only you will be able to open the original link.</Text>;
}

export function ArchivePage() {
	const artifacts = route.useLoaderData();
	const refresh = useRefresh();
	const toast = useAppToast();
	const mobile = useIsMobile();
	const heading = useRef<HTMLHeadingElement>(null);
	const [action, setAction] = useState<Action | null>(null);
	usePageTitle('Archive');

	async function refreshAfterChange() {
		await refresh();
		heading.current?.focus();
	}

	const time = (artifact: ArchivedArtifact, format: 'date' | 'date_time') => (
		<Timestamp value={sqliteToIso(artifact.archived_at)} format={format} />
	);
	const actions = (artifact: ArchivedArtifact) => (
		<HStack gap={1} vAlign="center" hAlign="end">
			<Button label="Restore" size="sm" variant="secondary" onClick={() => setAction({ kind: 'Restore', artifact })} />
			<MoreMenu
				label={`Actions for ${displayTitle(artifact)}`}
				alignment="end"
				size={mobile ? 'lg' : 'sm'}
				items={[{ label: 'Delete…', variant: 'destructive', onClick: () => setAction({ kind: 'Delete', artifact }) }]}
			/>
		</HStack>
	);
	const columns: TableColumn<ArchivedArtifact>[] = [
		{ key: 'title', header: 'Title', width: proportional(3), renderCell: displayTitle },
		{
			key: 'destination',
			header: 'Restores to',
			width: proportional(2),
			renderCell: (artifact) => (
				<VStack gap={0}>
					<Text>{artifact.restore_dir_name}</Text>
					{artifact.original_dir_missing && <Text type="supporting" color="secondary">Original folder deleted</Text>}
				</VStack>
			),
		},
		{ key: 'access', header: 'Access after restore', width: proportional(2), renderCell: visibilityText },
		{ key: 'archived', header: 'Archived', width: proportional(2), renderCell: (artifact) => time(artifact, 'date_time') },
		{ key: 'actions', header: '', width: pixel(128), align: 'end', renderCell: actions },
	];

	return (
		<Layout
			height="fill"
			contentWidth={960}
			padding={mobile ? 4 : 6}
			header={
				<LayoutHeader hasDivider>
					<Heading level={1} ref={(el) => {
						heading.current = el;
						if (el) el.tabIndex = -1;
					}}>Archive</Heading>
				</LayoutHeader>
			}
			content={
				<LayoutContent>
					<VStack gap={4}>
						{artifacts.length > 0 && <Text color="secondary">Archived artifacts are offline. Restore an artifact to reactivate its link.</Text>}
						{artifacts.length === 0 ? (
							<Center padding={6}>
								<EmptyState title="Archive is empty" description="Choose Archive from an artifact’s menu to take it offline." />
							</Center>
						) : mobile ? (
							<List density="balanced">
								{artifacts.map((artifact) => (
									<ListItem
										key={artifact.id}
										label={displayTitle(artifact)}
										description={
											<>
												{artifact.restore_dir_name}{artifact.original_dir_missing ? ' (original folder deleted)' : ''}
												{' · '}{visibilityText(artifact)}{' · '}{time(artifact, 'date')}
											</>
										}
										endContent={actions(artifact)}
									/>
								))}
							</List>
						) : (
							<Table idKey="id" data={artifacts} columns={columns} hasHover />
						)}
					</VStack>
					{action && (
						<ArchiveActionDialog
							title={`${action.kind} “${displayTitle(action.artifact)}”?`}
							action={action.kind}
							onClose={() => setAction(null)}
							onStale={async (message) => {
								toast.error(message);
								await refreshAfterChange();
							}}
							onConfirm={async () => {
								const { artifact } = action;
								if (action.kind === 'Delete') {
									await api.deleteArtifact(artifact.id, artifact.archive_id);
									return async () => {
										toast.info('Artifact deleted');
										await refreshAfterChange();
									};
								}
								const { dir_id } = await api.restoreArtifact(artifact.id, artifact.archive_id, artifact.restore_dir_id);
								return async () => {
									toast.info(`Restored to ${artifact.restore_dir_name}`, <Link href={`/admin/d/${dir_id}`}>View folder</Link>);
									await refreshAfterChange();
								};
							}}
						>
							{action.kind === 'Delete' ? (
								<Text>This permanently deletes the artifact and its files.</Text>
							) : (
								<>
									<Text>
										{action.artifact.original_dir_missing
											? `The original folder was deleted. This artifact will return to ${action.artifact.restore_dir_name}.`
											: `This artifact will return to ${action.artifact.restore_dir_name}.`}
									</Text>
									<RestoreAccess artifact={action.artifact} />
								</>
							)}
						</ArchiveActionDialog>
					)}
				</LayoutContent>
			}
		/>
	);
}
