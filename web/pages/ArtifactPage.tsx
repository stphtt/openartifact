import { Layout, LayoutContent, LayoutHeader } from '@astryxdesign/core/Layout';
import { Heading } from '@astryxdesign/core/Heading';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { VStack } from '@astryxdesign/core/VStack';
import { getRouteApi, useRouter } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { ArtifactDialogs } from '../artifacts/ArtifactDialogs';
import type { ArtifactDialogState } from '../artifacts/artifactMenu';
import { ArtifactHeader } from '../artifacts/ArtifactHeader';
import { PreviewFrame } from '../artifacts/PreviewFrame';
import { usePreviewAge } from '../artifacts/usePreviewAge';
import { useDirs, useRefresh } from '../hooks/useDirs';
import { useIsMobile } from '../hooks/useIsMobile';
import { usePageTitle } from '../hooks/usePageTitle';
import { displayTitle } from '../lib/format';
import { ancestorIds } from '../lib/tree';

const route = getRouteApi('/admin/d/$dirId/a/$artifactId');

export function ArtifactPageSkeleton() {
	return (
		<Layout
			height="fill"
			padding={0}
			header={
				<LayoutHeader hasDivider>
					<VStack gap={2}>
						<Heading level={4} accessibilityLevel={1}>
							…
						</Heading>
						<Skeleton width={180} height={16} />
					</VStack>
				</LayoutHeader>
			}
			content={
				<LayoutContent padding={0} isScrollable={false}>
					<Skeleton height="100%" radius="none" />
				</LayoutContent>
			}
		/>
	);
}

export function ArtifactPage() {
	const { artifact, fetchedAt } = route.useLoaderData();
	const dirs = useDirs();
	const isMobile = useIsMobile();
	const router = useRouter();
	const refresh = useRefresh();
	const [dialog, setDialog] = useState<ArtifactDialogState>(null);
	usePageTitle(displayTitle(artifact));

	// The frame keeps its signed URL until the content changes or the user asks for a fresh one, so a rename or a sharing
	// change never reloads it. `wanted` is the time of the reload request; the next fetch at or after it is adopted.
	const [preview, setPreview] = useState({ id: artifact.id, updated: artifact.content_updated_at, src: artifact.preview_url, fetchedAt });
	const [wanted, setWanted] = useState<number | null>(null);
	if (preview.id !== artifact.id || preview.updated !== artifact.content_updated_at || (wanted !== null && fetchedAt >= wanted)) {
		setPreview({ id: artifact.id, updated: artifact.content_updated_at, src: artifact.preview_url, fetchedAt });
		setWanted(null);
	}
	const isStale = usePreviewAge(preview.fetchedAt);
	const reload = () => {
		setWanted(Date.now());
		void refresh();
	};

	const dir = dirs.find((d) => d.id === artifact.dir_id);
	const ancestors = useMemo(() => {
		const byId = new Map(dirs.map((d) => [d.id, d]));
		return ancestorIds(dirs, artifact.dir_id).flatMap((id) => byId.get(id) ?? []);
	}, [dirs, artifact.dir_id]);

	return (
		<Layout
			height="fill"
			padding={0}
			header={
				<ArtifactHeader
					artifact={artifact}
					ancestors={ancestors}
					dir={dir}
					isMobile={isMobile}
					isStale={isStale}
					onReload={reload}
					onOpen={setDialog}
				/>
			}
			content={
				<LayoutContent padding={0} isScrollable={false}>
					<PreviewFrame
						src={preview.src}
						title={displayTitle(artifact)}
						frameKey={`${preview.updated}|${preview.src}`}
						isMobile={isMobile}
					/>
					<ArtifactDialogs
						state={dialog}
						dirs={dirs}
						onClose={() => setDialog(null)}
						onChanged={async (moved) => {
							if (moved) {
								await router.navigate({
									to: '/admin/d/$dirId/a/$artifactId',
									params: { dirId: moved.dir_id, artifactId: artifact.id },
									replace: true,
								});
							}
							await refresh();
						}}
						onDeleted={async () => {
							// Leave first, so the page never refetches the deleted artifact into a 404.
							await router.navigate({ to: '/admin/d/$dirId', params: { dirId: artifact.dir_id }, replace: true });
							await refresh();
						}}
					/>
				</LayoutContent>
			}
		/>
	);
}
