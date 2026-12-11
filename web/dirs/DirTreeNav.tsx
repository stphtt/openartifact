import { Badge } from '@astryxdesign/core/Badge';
import { SideNavItem } from '@astryxdesign/core/SideNav';
import { Folder, House, Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import { buildTree, type DirNode } from '../lib/tree';
import type { Dir } from '../lib/types';
import { useTreeToggles } from './useTreeToggles';

export function DirTreeNav({
	dirs,
	currentDirId,
	renderActions,
	onNewDir,
}: {
	dirs: Dir[];
	currentDirId: string | null;
	renderActions?: (dir: Dir, depth: number) => ReactNode;
	onNewDir?: () => void;
}) {
	const { isExpanded, toggle } = useTreeToggles(dirs, currentDirId);

	const renderNode = (node: DirNode, depth: number): ReactNode => {
		const hasChildren = node.children.length > 0;
		return (
			<SideNavItem
				key={node.id}
				label={node.name}
				icon={node.is_home ? House : Folder}
				href={`/admin/d/${node.id}`}
				isSelected={node.id === currentDirId}
				endContent={node.artifact_count > 0 ? <Badge label={String(node.artifact_count)} /> : undefined}
				actions={renderActions?.(node, depth)}
				collapsible={hasChildren ? { isCollapsed: !isExpanded(node), onCollapsedChange: () => toggle(node) } : false}
				data-testid={`dir-row:${node.id}`}
			>
				{hasChildren ? node.children.map((c) => renderNode(c, depth + 1)) : undefined}
			</SideNavItem>
		);
	};

	return (
		<>
			{buildTree(dirs).map((n) => renderNode(n, 1))}
			{dirs.some((d) => d.is_home) ? (
				<SideNavItem
					label="New dir"
					icon={Plus}
					href="/admin"
					onClick={(e) => {
						e.preventDefault();
						onNewDir?.();
					}}
				/>
			) : null}
		</>
	);
}
