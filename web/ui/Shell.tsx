import { AppShell } from '@astryxdesign/core/AppShell';
import { ContextMenu } from '@astryxdesign/core/ContextMenu';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { SideNav, SideNavHeading, SideNavItem, SideNavSection } from '@astryxdesign/core/SideNav';
import { useRouterState } from '@tanstack/react-router';
import { Archive, Bot, Clock, Settings, Users } from 'lucide-react';
import { useState, type MouseEvent, type ReactNode } from 'react';
import { useSession } from '../api/session';
import { DirDialogs } from '../dirs/DirDialogs';
import { dirMenuItems, type DirDialogState } from '../dirs/dirMenu';
import { DirTreeNav } from '../dirs/DirTreeNav';
import { useDirActions } from '../dirs/useDirActions';
import { useDirs } from '../hooks/useDirs';
import { useIsMobile } from '../hooks/useIsMobile';
import { dirDepth } from '../lib/tree';
import type { Dir } from '../lib/types';
import { AccountFooter } from './AccountFooter';
import { Logo } from './Logo';
import type { MenuItem } from './menu';

const DIR_PATH = /^\/admin\/d\/([^/]+)/;
const ARTIFACT_PATH = /^\/admin\/d\/[^/]+\/a\//;

export function Shell({ children }: { children: ReactNode }) {
	const dirs = useDirs();
	const user = useSession();
	const isMobile = useIsMobile();
	const pathname = useRouterState({ select: (s) => s.location.pathname });
	const actions = useDirActions(dirs);
	const [dialog, setDialog] = useState<DirDialogState>(null);
	// The row under the last right-click; the context menu shows that dir's menu, or `New dir` off any row.
	const [menuDir, setMenuDir] = useState<Dir | null>(null);
	const home = dirs.find((d) => d.is_home);
	const contextItems: MenuItem[] = menuDir
		? dirMenuItems(menuDir, dirDepth(dirs, menuDir.id), setDialog)
		: home
			? [{ label: 'New dir', onClick: () => setDialog({ kind: 'create', parent: home }) }]
			: [];
	const onTreeContextMenu = (e: MouseEvent) => {
		const row = e.target instanceof Element ? e.target.closest('[data-testid^="dir-row:"]') : null;
		const id = row?.getAttribute('data-testid')?.slice('dir-row:'.length);
		setMenuDir(dirs.find((d) => d.id === id) ?? null);
	};
	const currentDirId = DIR_PATH.exec(pathname)?.[1] ?? null;
	// The artifact page supplies its own back button, so the library's mobile nav steps aside there.
	const mobileNav = isMobile && ARTIFACT_PATH.test(pathname) ? false : undefined;

	return (
		<AppShell
			mobileNav={mobileNav}
			sideNav={
				<SideNav
					collapsible
					header={<SideNavHeading icon={<Logo size={32} />} heading="openartifact" headingHref="/admin" />}
					footer={user ? <AccountFooter user={user} /> : undefined}
				>
					<SideNavSection title="Artifacts">
						<SideNavItem label="Recent" icon={Clock} href="/admin/recent" isSelected={pathname === '/admin/recent'} />
						<SideNavItem label="Archive" icon={Archive} href="/admin/archive" isSelected={pathname === '/admin/archive'} />
						<ContextMenu
							label="Dir actions"
							items={contextItems}
							onContextMenu={onTreeContextMenu}
							onOpenChange={(o) => !o && setMenuDir(null)}
						>
							<DirTreeNav
								dirs={dirs}
								currentDirId={currentDirId}
								renderActions={(dir, depth) => (
									<MoreMenu size="sm" label={`Actions for ${dir.name}`} alignment="end" items={dirMenuItems(dir, depth, setDialog)} />
								)}
								onNewDir={() => home && setDialog({ kind: 'create', parent: home })}
							/>
						</ContextMenu>
					</SideNavSection>
					<SideNavSection title="Account">
						{user?.is_admin ? (
							<SideNavItem label="Users" icon={Users} href="/admin/users" isSelected={pathname === '/admin/users'} />
						) : null}
						<SideNavItem label="Settings" icon={Settings} href="/admin/settings" isSelected={pathname === '/admin/settings'} />
						<SideNavItem label="For agents" icon={Bot} href="/admin/agent" isSelected={pathname === '/admin/agent'} />
					</SideNavSection>
				</SideNav>
			}
		>
			{children}
			<DirDialogs state={dialog} dirs={dirs} onClose={() => setDialog(null)} onChanged={actions.onChanged} onDeleted={actions.onDeleted} />
		</AppShell>
	);
}
