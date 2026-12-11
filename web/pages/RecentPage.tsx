import { Center } from '@astryxdesign/core/Center';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Heading } from '@astryxdesign/core/Heading';
import { Layout, LayoutContent, LayoutHeader } from '@astryxdesign/core/Layout';
import { getRouteApi } from '@tanstack/react-router';
import { useState } from 'react';
import { ArtifactDialogs } from '../artifacts/ArtifactDialogs';
import type { ArtifactDialogState } from '../artifacts/artifactMenu';
import { ArtifactList, ArtifactTable } from '../artifacts/ArtifactTable';
import { useDirs, useRefresh } from '../hooks/useDirs';
import { useIsMobile } from '../hooks/useIsMobile';
import { usePageTitle } from '../hooks/usePageTitle';

const route = getRouteApi('/admin/recent');

export function RecentPage() {
	const artifacts = route.useLoaderData();
	const dirs = useDirs();
	const isMobile = useIsMobile();
	const refresh = useRefresh();
	const [dialog, setDialog] = useState<ArtifactDialogState>(null);
	usePageTitle('Recent');

	return (
		<Layout
			height="fill"
			contentWidth={960}
			padding={isMobile ? 4 : 6}
			header={
				<LayoutHeader hasDivider>
					<Heading level={1}>Recent</Heading>
				</LayoutHeader>
			}
			content={
				<LayoutContent>
					{artifacts.length === 0 ? (
						<Center padding={6}>
							<EmptyState title="Nothing published yet" description="Artifacts you publish or update appear here, newest first." />
						</Center>
					) : isMobile ? (
						<ArtifactList artifacts={artifacts} onOpen={setDialog} />
					) : (
						<ArtifactTable artifacts={artifacts} showDir onOpen={setDialog} />
					)}
					<ArtifactDialogs state={dialog} dirs={dirs} onClose={() => setDialog(null)} onChanged={refresh} onDeleted={refresh} />
				</LayoutContent>
			}
		/>
	);
}
