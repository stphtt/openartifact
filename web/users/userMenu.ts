import type { UserRow } from '../api/types';
import type { MenuItem } from '../ui/menu';

export type UserDialogState = { kind: 'new' } | { kind: 'tokens' | 'newToken' | 'reset' | 'role' | 'delete'; user: UserRow } | null;

/**
 * The row actions menu. Your own row has no role or delete item (the server refuses both), and no reset password: resetting
 * your own password signs you out with no new session, and Settings has Change password for that.
 * `withTokens` adds the Tokens and New token items, for the mobile list where the row has no room for those buttons.
 */
export function userMenuItems(user: UserRow, meId: number | undefined, open: (s: UserDialogState) => void, withTokens = false): MenuItem[] {
	const items: MenuItem[] = [];
	if (withTokens) {
		items.push(
			{ label: `Tokens · ${user.token_count}`, onClick: () => open({ kind: 'tokens', user }) },
			{ label: 'New token', onClick: () => open({ kind: 'newToken', user }) },
		);
	}
	if (user.id !== meId) {
		items.push(
			{ label: 'Reset password', onClick: () => open({ kind: 'reset', user }) },
			{ label: user.is_admin ? 'Remove administrator' : 'Make administrator', onClick: () => open({ kind: 'role', user }) },
			{ type: 'divider' },
			{ label: 'Delete user', variant: 'destructive', onClick: () => open({ kind: 'delete', user }) },
		);
	}
	return items;
}
