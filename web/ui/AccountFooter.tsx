import { Item } from '@astryxdesign/core/Item';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { useSideNavCollapse } from '@astryxdesign/core/SideNav';
import { useRouter } from '@tanstack/react-router';
import { LogOut } from 'lucide-react';
import { ApiError, api, errorMessage } from '../api/client';
import { setSession } from '../api/session';
import type { User } from '../api/types';
import { useAppToast } from '../hooks/useAppToast';
import { UserAvatar } from './UserAvatar';

export function AccountFooter({ user }: { user: User }) {
	const { isCollapsed } = useSideNavCollapse();
	const router = useRouter();
	const toast = useAppToast();

	const logout = async () => {
		try {
			await api.logout();
		} catch (e) {
			// A 401 means the session is already gone, which is what logging out is for.
			if (!(e instanceof ApiError && e.status === 401)) {
				toast.error(errorMessage(e));
				return;
			}
		}
		setSession(null);
		await router.navigate({ to: '/login', replace: true });
	};
	const items = [{ label: 'Log out', icon: LogOut, onClick: () => void logout() }];

	if (isCollapsed) {
		return (
			<MoreMenu
				label={`Account: ${user.username}`}
				icon={<UserAvatar username={user.username} size="sm" />}
				placement="end"
				alignment="end"
				items={items}
			/>
		);
	}
	return (
		<Item
			density="compact"
			startContent={<UserAvatar username={user.username} size="sm" />}
			label={user.username}
			description={user.is_admin ? 'Administrator' : 'Member'}
			endContent={<MoreMenu label="Account menu" size="sm" placement="above" alignment="end" items={items} />}
		/>
	);
}
