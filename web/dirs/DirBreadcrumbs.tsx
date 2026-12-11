import { BreadcrumbItem, Breadcrumbs } from '@astryxdesign/core/Breadcrumbs';
import { useRouter } from '@tanstack/react-router';
import { House } from 'lucide-react';
import { useIsMobile } from '../hooks/useIsMobile';
import type { Dir } from '../lib/types';

/** Root-first ancestor links ending in the current dir. On mobile the middle ancestors collapse into one `…` menu. */
export function DirBreadcrumbs({
	ancestors,
	current,
	label,
}: {
	ancestors: Dir[];
	current: { name: string; is_home?: boolean };
	label: string;
}) {
	const isMobile = useIsMobile();
	const router = useRouter();
	const collapse = isMobile && ancestors.length > 2;
	const icon = (d: { is_home?: boolean }) => (d.is_home ? <House size="1em" /> : undefined);

	const crumb = (d: Dir) => (
		<BreadcrumbItem key={d.id} href={`/admin/d/${d.id}`} startIcon={icon(d)}>
			{d.name}
		</BreadcrumbItem>
	);

	const collapsed = (
		<BreadcrumbItem
			key="collapsed"
			menu={ancestors.slice(1, -1).map((d) => ({
				id: d.id,
				label: d.name,
				onClick: () => void router.navigate({ to: '/admin/d/$dirId', params: { dirId: d.id } }),
			}))}
		>
			…
		</BreadcrumbItem>
	);
	const trail = collapse ? [crumb(ancestors[0]), collapsed, crumb(ancestors[ancestors.length - 1])] : ancestors.map(crumb);

	return (
		<Breadcrumbs variant="supporting" label={label}>
			{trail}
			<BreadcrumbItem isCurrent startIcon={icon(current)}>
				{current.name}
			</BreadcrumbItem>
		</Breadcrumbs>
	);
}
