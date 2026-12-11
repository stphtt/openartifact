import { HStack } from '@astryxdesign/core/HStack';
import { Link } from '@astryxdesign/core/Link';
import { List, ListItem } from '@astryxdesign/core/List';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { pixel, proportional, Table } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { Timestamp } from '@astryxdesign/core/Timestamp';
import { Folder, House } from 'lucide-react';
import type { ReactNode } from 'react';
import { plural, sqliteToIso } from '../lib/format';
import type { Dir } from '../lib/types';
import { dirMenuItems, type DirDialogState } from './dirMenu';

const dirIcon = (d: Dir) => (d.is_home ? <House size="1em" /> : <Folder size="1em" />);

/** Sub-dir table (desktop). `depth` is the depth of the dir that holds these rows, so each row's menu uses `depth + 1`. */
export function DirTable({ dirs, depth, open }: { dirs: Dir[]; depth: number; open: (s: DirDialogState) => void }) {
	return (
		<Table
			data={dirs}
			idKey="id"
			hasHover
			columns={[
				{
					key: 'name',
					header: 'Name',
					width: proportional(3),
					renderCell: (d) => (
						<HStack gap={2} vAlign="center">
							{dirIcon(d)}
							<Link href={`/admin/d/${d.id}`}>{d.name}</Link>
						</HStack>
					),
				},
				{
					key: 'artifacts',
					header: 'Artifacts',
					width: pixel(120),
					renderCell: (d) => (
						<Text type="supporting" color="secondary">
							{d.artifact_count}
						</Text>
					),
				},
				{
					key: 'updated',
					header: 'Updated',
					width: pixel(200),
					renderCell: (d) => (d.content_updated_at ? <Timestamp value={sqliteToIso(d.content_updated_at)} format="date_time" /> : '—'),
				},
				{
					key: 'actions',
					header: '',
					width: pixel(96),
					align: 'end',
					renderCell: (d) => (
						<MoreMenu size="sm" label={`Actions for ${d.name}`} alignment="end" items={dirMenuItems(d, depth + 1, open)} />
					),
				},
			]}
		/>
	);
}

/** The mobile list: sub-dir rows first, then whatever the page puts in `children` (artifact rows). */
export function DirRows({
	dirs,
	depth,
	open,
	children,
}: {
	dirs: Dir[];
	depth: number;
	open: (s: DirDialogState) => void;
	children?: ReactNode;
}) {
	return (
		<List density="balanced">
			{dirs.map((d) => (
				<ListItem
					key={d.id}
					href={`/admin/d/${d.id}`}
					startContent={dirIcon(d)}
					label={d.name}
					description={d.artifact_count > 0 ? plural(d.artifact_count, 'artifact') : '—'}
					endContent={<MoreMenu size="lg" label={`Actions for ${d.name}`} alignment="end" items={dirMenuItems(d, depth + 1, open)} />}
				/>
			))}
			{children}
		</List>
	);
}
