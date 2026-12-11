import { Button } from '@astryxdesign/core/Button';
import { Code } from '@astryxdesign/core/Code';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { HStack } from '@astryxdesign/core/HStack';
import { Layout, LayoutContent, LayoutFooter } from '@astryxdesign/core/Layout';
import { MetadataList, MetadataListItem } from '@astryxdesign/core/MetadataList';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { pixel, proportional, Table } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { api } from '../api/client';
import type { DirStats } from '../api/types';
import { useAsync } from '../hooks/useAsync';
import { formatBytes } from '../lib/format';
import { AsyncState } from '../ui/AsyncState';

type Row = { key: string; r2Key: string; artifactId: string; title: string; revision: number; type: string; size: number };

function rowsOf(stats: DirStats): Row[] {
	return stats.artifacts.flatMap((a) =>
		a.files.map((f) => ({
			key: `${a.id}:${f.path}`,
			r2Key: f.r2_key,
			artifactId: a.id,
			title: a.title,
			revision: a.revision,
			type: f.content_type.split(';')[0],
			size: f.size,
		})),
	);
}

function StatsBody({ stats, highlightId }: { stats: DirStats; highlightId?: string }) {
	const rows = rowsOf(stats);
	return (
		<VStack gap={4}>
			<MetadataList columns={2}>
				<MetadataListItem label="Dir (D1 dirs.id)">
					<Code>{stats.dir.id}</Code>
				</MetadataListItem>
				<MetadataListItem label="Artifacts">
					{stats.artifacts.length} · {formatBytes(stats.total_bytes)} total
				</MetadataListItem>
				<MetadataListItem label="R2 key pattern">
					<Code>{stats.storage.key_pattern}</Code>
				</MetadataListItem>
				<MetadataListItem label="Inventory">
					<Code>D1 {stats.storage.d1_table}</Code>
				</MetadataListItem>
			</MetadataList>
			<Text type="supporting" color="secondary">
				Each artifact owns the prefix <Code>{stats.storage.r2_key_prefix}&lt;id&gt;/</Code> — its <Code>index.html</Code> plus any assets by
				relative path. A dir is a D1 grouping: moving an artifact rewrites <Code>dir_id</Code> and leaves every object untouched.
			</Text>
			{rows.length === 0 ? (
				<Text type="supporting">No objects yet.</Text>
			) : (
				<Table
					data={rows}
					idKey="key"
					density="compact"
					columns={[
						{
							key: 'r2Key',
							header: 'R2 object key',
							width: proportional(4),
							renderCell: (r) => (
								<Text type="code" weight={r.artifactId === highlightId ? 'semibold' : undefined}>
									{r.r2Key}
								</Text>
							),
						},
						{
							key: 'artifact',
							header: 'Artifact',
							width: proportional(2),
							renderCell: (r) => `${r.title || '—'} v${r.revision}`,
						},
						{ key: 'type', header: 'Type', width: pixel(110), renderCell: (r) => r.type },
						{ key: 'size', header: 'Size', width: pixel(90), align: 'end', renderCell: (r) => formatBytes(r.size) },
					]}
				/>
			)}
		</VStack>
	);
}

/** Where a dir's data lives in D1 and R2. `highlightId` bolds one artifact's objects. */
export function NerdStatsDialog({ dirId, highlightId, onClose }: { dirId: string; highlightId?: string; onClose(): void }) {
	const { state, reload } = useAsync(() => api.dirStats(dirId), [dirId]);
	return (
		<Dialog isOpen onOpenChange={(open) => !open && onClose()} width={760}>
			<Layout
				header={<DialogHeader title="Nerd stats" subtitle="Where this dir's data actually lives." onOpenChange={() => onClose()} />}
				content={
					<LayoutContent>
						<AsyncState
							state={state}
							onRetry={reload}
							loading={
								<VStack gap={3}>
									<Skeleton height="6rem" />
									<Skeleton height="9rem" />
								</VStack>
							}
						>
							{(stats) => <StatsBody stats={stats} highlightId={highlightId} />}
						</AsyncState>
					</LayoutContent>
				}
				footer={
					<LayoutFooter>
						<HStack hAlign="end">
							<Button variant="primary" label="Done" onClick={onClose} />
						</HStack>
					</LayoutFooter>
				}
			/>
		</Dialog>
	);
}
