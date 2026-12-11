import { Button } from '@astryxdesign/core/Button';
import { Center } from '@astryxdesign/core/Center';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Layout, LayoutContent, LayoutHeader } from '@astryxdesign/core/Layout';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { VStack } from '@astryxdesign/core/VStack';
import { getRouteApi } from '@tanstack/react-router';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { DirBreadcrumbs } from '../dirs/DirBreadcrumbs';
import { DirDialogs } from '../dirs/DirDialogs';
import { dirPageMenuItems, MAX_DEPTH_REASON, type DirDialogState } from '../dirs/dirMenu';
import { DirRows, DirTable } from '../dirs/DirTable';
import { NerdStatsDialog } from '../dirs/NerdStatsDialog';
import { useDirActions } from '../dirs/useDirActions';
import { useDirs } from '../hooks/useDirs';
import { useIsMobile } from '../hooks/useIsMobile';
import { usePageTitle } from '../hooks/usePageTitle';
import { canCreateSubDir } from '../lib/tree';

const route = getRouteApi('/admin/d/$dirId/');

export function DirPageSkeleton() {
	return (
		<VStack gap={4} padding={6}>
			<Skeleton width="30%" height="2rem" />
			<Skeleton height="3.5rem" />
			<Skeleton height="12rem" />
		</VStack>
	);
}

export function DirPage() {
	const { dir, ancestors, children, artifacts } = route.useLoaderData();
	const dirs = useDirs();
	const isMobile = useIsMobile();
	const actions = useDirActions(dirs);
	const [dialog, setDialog] = useState<DirDialogState>(null);
	const [nerdStats, setNerdStats] = useState(false);
	usePageTitle(dir.name);

	const depth = ancestors.length + 1;
	const isEmpty = children.length === 0 && artifacts.length === 0;

	return (
		<Layout
			height="fill"
			contentWidth={960}
			padding={isMobile ? 4 : 6}
			header={
				<LayoutHeader hasDivider>
					<VStack gap={2}>
						<DirBreadcrumbs ancestors={ancestors} current={dir} label="Dir path" />
						<HStack hAlign="between" vAlign="center" wrap="wrap" gap={3}>
							<Heading level={1}>{dir.name}</Heading>
							<HStack gap={2} vAlign="center">
								{/* Task 7 enables Add and opens the "Add an artifact" dialog. */}
								<Button variant="primary" size="sm" label="Add" icon={<Plus size="1em" />} isDisabled />
								<MoreMenu
									size="sm"
									label="Dir actions"
									alignment="end"
									items={dirPageMenuItems(dir, depth, setDialog, () => setNerdStats(true))}
								/>
							</HStack>
						</HStack>
					</VStack>
				</LayoutHeader>
			}
			content={
				<LayoutContent>
					{isEmpty ? (
						<Center padding={6}>
							<EmptyState
								title="This dir is empty"
								description="Add a sub-dir to organise, or publish an artifact into it."
								actions={
									<>
										<Button
											variant="secondary"
											label="New sub-dir"
											isDisabled={!canCreateSubDir(depth)}
											tooltip={canCreateSubDir(depth) ? undefined : MAX_DEPTH_REASON}
											onClick={() => setDialog({ kind: 'create', parent: dir })}
										/>
										<Button variant="primary" label="Add artifact" isDisabled />
									</>
								}
							/>
						</Center>
					) : isMobile ? (
						<DirRows dirs={children} depth={depth} open={setDialog}>
							{/* Task 7: artifact rows go here. */}
						</DirRows>
					) : (
						<VStack gap={6}>
							{children.length > 0 ? <DirTable dirs={children} depth={depth} open={setDialog} /> : null}
							{/* Task 7: artifacts table goes here. */}
						</VStack>
					)}
					<DirDialogs
						state={dialog}
						dirs={dirs}
						onClose={() => setDialog(null)}
						onChanged={actions.onChanged}
						onDeleted={actions.onDeleted}
					/>
					{nerdStats ? <NerdStatsDialog dirId={dir.id} onClose={() => setNerdStats(false)} /> : null}
				</LayoutContent>
			}
		/>
	);
}
