import { EmptyState } from '@astryxdesign/core/EmptyState';
import { HStack } from '@astryxdesign/core/HStack';
import { IconButton } from '@astryxdesign/core/IconButton';
import { Link } from '@astryxdesign/core/Link';
import { List, ListItem } from '@astryxdesign/core/List';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { pixel, proportional, Table, type TableColumn } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { Timestamp } from '@astryxdesign/core/Timestamp';
import { Copy } from 'lucide-react';
import { displayTitle, formatBytes, sqliteToIso } from '../lib/format';
import { VISIBILITY, visibilityText } from '../lib/visibility';
import { artifactMenuItems, type ArtifactDialogState, type ListArtifact } from './artifactMenu';
import { useCopyLink } from './useCopyLink';

const artifactHref = (a: ListArtifact) => `/admin/d/${a.dir_id}/a/${a.id}`;

function VisibilityCell({ a }: { a: ListArtifact }) {
	return (
		<HStack gap={2} vAlign="center">
			<StatusDot variant={VISIBILITY[a.visibility].dot} label={VISIBILITY[a.visibility].label} />
			<Text type="supporting">{visibilityText(a)}</Text>
		</HStack>
	);
}

/** The artifacts table (desktop). `showDir` adds the Dir column (Recent). */
export function ArtifactTable({
	artifacts,
	showDir = false,
	onOpen,
}: {
	artifacts: ListArtifact[];
	showDir?: boolean;
	onOpen(s: ArtifactDialogState): void;
}) {
	const copy = useCopyLink();
	const dirColumn: TableColumn<ListArtifact> = {
		key: 'dir',
		header: 'Dir',
		width: proportional(2, { minWidth: 100 }),
		renderCell: (a) => <Link href={`/admin/d/${a.dir_id}`}>{a.dir_name}</Link>,
	};
	const columns: (TableColumn<ListArtifact> | false)[] = [
		{
			key: 'title',
			header: 'Title',
			width: proportional(3),
			renderCell: (a) => <Link href={artifactHref(a)}>{displayTitle(a)}</Link>,
		},
		showDir && dirColumn,
		{
			key: 'version',
			header: 'Version',
			width: pixel(80),
			renderCell: (a) => (
				<Text type="supporting" color="secondary">
					v{a.revision}
				</Text>
			),
		},
		{ key: 'visibility', header: 'Visibility', width: pixel(170), renderCell: (a) => <VisibilityCell a={a} /> },
		{ key: 'files', header: 'Files', width: pixel(100), renderCell: (a) => `${a.files} · ${formatBytes(a.size)}` },
		{
			key: 'updated',
			header: 'Updated',
			width: pixel(170),
			renderCell: (a) => <Timestamp value={sqliteToIso(a.content_updated_at)} format="date_time" />,
		},
		{
			key: 'actions',
			header: '',
			width: pixel(96),
			align: 'end',
			renderCell: (a) => (
				<HStack gap={1} hAlign="end" vAlign="center">
					<IconButton variant="ghost" size="sm" label="Copy link" icon={<Copy size="1em" />} onClick={() => void copy(a)} />
					<MoreMenu
						size="sm"
						label={`Actions for ${displayTitle(a)}`}
						alignment="end"
						items={artifactMenuItems(a, onOpen, copy, ['copy'])}
					/>
				</HStack>
			),
		},
	];
	return (
		<Table
			data={artifacts}
			idKey="id"
			hasHover
			columns={columns.filter((c) => c !== false)}
			emptyState={<EmptyState isCompact title="No artifacts yet" description="Use Add to get publish instructions for an agent." />}
		/>
	);
}

/** Mobile artifact rows, to sit inside a `List` (the dir page puts them after its sub-dir rows). */
export function ArtifactRows({ artifacts, onOpen }: { artifacts: ListArtifact[]; onOpen(s: ArtifactDialogState): void }) {
	const copy = useCopyLink();
	return (
		<>
			{artifacts.map((a) => (
				<ListItem
					key={a.id}
					href={artifactHref(a)}
					startContent={<StatusDot variant={VISIBILITY[a.visibility].dot} label={VISIBILITY[a.visibility].label} />}
					label={displayTitle(a)}
					description={
						<>
							{a.dir_name ? `${a.dir_name} · ` : ''}v{a.revision} · {visibilityText(a)} ·{' '}
							<Timestamp value={sqliteToIso(a.content_updated_at)} format="date" />
						</>
					}
					endContent={
						<MoreMenu size="lg" label={`Actions for ${displayTitle(a)}`} alignment="end" items={artifactMenuItems(a, onOpen, copy)} />
					}
				/>
			))}
		</>
	);
}

/** The mobile list on its own (Recent). */
export function ArtifactList({ artifacts, onOpen }: { artifacts: ListArtifact[]; onOpen(s: ArtifactDialogState): void }) {
	return (
		<List density="balanced">
			<ArtifactRows artifacts={artifacts} onOpen={onOpen} />
		</List>
	);
}
