import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { IconButton } from '@astryxdesign/core/IconButton';
import { LayoutHeader } from '@astryxdesign/core/Layout';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { Text } from '@astryxdesign/core/Text';
import { Timestamp } from '@astryxdesign/core/Timestamp';
import { ChevronLeft, RefreshCw } from 'lucide-react';
import type { Artifact } from '../api/types';
import { DirBreadcrumbs } from '../dirs/DirBreadcrumbs';
import { displayTitle, formatBytes, plural, sqliteToIso } from '../lib/format';
import type { Dir } from '../lib/types';
import { VISIBILITY, visibilityText } from '../lib/visibility';
import type { MenuItem } from '../ui/menu';
import { artifactMenuItems, type ArtifactDialogState } from './artifactMenu';
import { useCopyLink } from './useCopyLink';

/** `v<rev> · <n> file(s) · <size>` */
const metaLine = (a: Artifact) => `v${a.revision} · ${plural(a.files, 'file')} · ${formatBytes(a.size)}`;

export type ArtifactHeaderProps = {
	artifact: Artifact;
	/** Root-first ancestors of the artifact's dir. */
	ancestors: Dir[];
	/** The artifact's own dir. */
	dir: Dir | undefined;
	isMobile: boolean;
	isStale: boolean;
	onReload(): void;
	onOpen(s: ArtifactDialogState): void;
};

export function ArtifactHeader({ artifact, ancestors, dir, isMobile, isStale, onReload, onOpen }: ArtifactHeaderProps) {
	const copy = useCopyLink();
	const title = displayTitle(artifact);
	const dot = <StatusDot variant={VISIBILITY[artifact.visibility].dot} label={VISIBILITY[artifact.visibility].label} />;
	const sharing = () => onOpen({ kind: 'share', artifact });

	if (isMobile) {
		// One section titled with the metadata; the library's menu has no divider inside a section, so they are dropped.
		const actions = artifactMenuItems(artifact, onOpen, copy, ['sharing']).filter(
			(i): i is Exclude<MenuItem, { type: 'divider' }> => !('type' in i && i.type === 'divider'),
		);
		const reload: MenuItem[] = isStale ? [{ label: 'Reload preview', onClick: onReload }] : [];
		return (
			<LayoutHeader hasDivider>
				<HStack gap={2} vAlign="center">
					<IconButton
						variant="ghost"
						size="lg"
						label={`Back to ${dir?.name ?? 'Dir'}`}
						icon={<ChevronLeft size="1.25em" />}
						href={`/admin/d/${artifact.dir_id}`}
					/>
					<Heading level={4} accessibilityLevel={1} maxLines={1} style={{ flex: 1, minWidth: 0 }}>
						{title}
					</Heading>
					<IconButton variant="ghost" size="lg" label={`Sharing: ${visibilityText(artifact)}`} icon={dot} onClick={sharing} />
					<MoreMenu
						size="lg"
						label="Artifact actions"
						alignment="end"
						items={[{ type: 'section', title: metaLine(artifact), items: [...reload, ...actions] as never }]}
					/>
				</HStack>
			</LayoutHeader>
		);
	}

	return (
		<LayoutHeader hasDivider>
			<HStack hAlign="between" vAlign="center" wrap="wrap" gap={3}>
				<HStack gap={2} vAlign="center">
					{dir ? <DirBreadcrumbs ancestors={ancestors} current={dir} currentHref={`/admin/d/${dir.id}`} label="Artifact path" /> : null}
					<Text type="supporting" color="secondary" aria-hidden>
						/
					</Text>
					<Heading level={4} accessibilityLevel={1} maxLines={1}>
						{title}
					</Heading>
					<Text type="supporting" color="secondary">
						{metaLine(artifact)} · Updated <Timestamp value={sqliteToIso(artifact.content_updated_at)} format="date_time" />
					</Text>
				</HStack>
				<HStack gap={2} vAlign="center">
					{isStale ? (
						<Button variant="secondary" size="sm" label="Reload preview" icon={<RefreshCw size="1em" />} onClick={onReload} />
					) : null}
					<Button variant="secondary" size="sm" label={visibilityText(artifact)} icon={dot} onClick={sharing} />
					<Button variant="primary" size="sm" label="Copy link" onClick={() => void copy(artifact)} />
					<MoreMenu
						size="sm"
						label="Artifact actions"
						alignment="end"
						items={artifactMenuItems(artifact, onOpen, copy, ['sharing', 'copy'])}
					/>
				</HStack>
			</HStack>
		</LayoutHeader>
	);
}
