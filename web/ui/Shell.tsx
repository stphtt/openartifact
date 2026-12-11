import { AppShell } from '@astryxdesign/core/AppShell';
import { SideNav, SideNavHeading, SideNavItem, SideNavSection } from '@astryxdesign/core/SideNav';
import { useRouterState } from '@tanstack/react-router';
import { Bot, Clock, Settings, Users } from 'lucide-react';
import type { ReactNode } from 'react';
import { useSession } from '../api/session';
import { DirTreeNav } from '../dirs/DirTreeNav';
import { useDirs } from '../hooks/useDirs';
import { useIsMobile } from '../hooks/useIsMobile';
import { AccountFooter } from './AccountFooter';
import { Logo } from './Logo';

const DIR_PATH = /^\/admin\/d\/([^/]+)/;
const ARTIFACT_PATH = /^\/admin\/d\/[^/]+\/a\//;

export function Shell({ children }: { children: ReactNode }) {
	const dirs = useDirs();
	const user = useSession();
	const isMobile = useIsMobile();
	const pathname = useRouterState({ select: (s) => s.location.pathname });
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
						<DirTreeNav dirs={dirs} currentDirId={currentDirId} />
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
		</AppShell>
	);
}
