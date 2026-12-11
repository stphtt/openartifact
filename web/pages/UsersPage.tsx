import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Layout, LayoutContent, LayoutHeader } from '@astryxdesign/core/Layout';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { VStack } from '@astryxdesign/core/VStack';
import { getRouteApi } from '@tanstack/react-router';
import { useState } from 'react';
import { NewTokenDialog } from '../account/NewTokenDialog';
import { TokensDialog } from '../account/TokensDialog';
import { userTokenSource } from '../account/tokenSource';
import { api } from '../api/client';
import { useSession } from '../api/session';
import { useRefresh } from '../hooks/useDirs';
import { useAppToast } from '../hooks/useAppToast';
import { useIsMobile } from '../hooks/useIsMobile';
import { usePageTitle } from '../hooks/usePageTitle';
import { NewUserDialog } from '../users/NewUserDialog';
import { ResetPasswordDialog } from '../users/ResetPasswordDialog';
import { UserConfirmDialog } from '../users/UserConfirmDialog';
import type { UserDialogState } from '../users/userMenu';
import { UserRows, UsersTable } from '../users/UsersTable';

const route = getRouteApi('/admin/users');

export function UsersPageSkeleton() {
	return (
		<VStack gap={4} padding={6}>
			<Skeleton width="30%" height="2rem" />
			<Skeleton height="3rem" />
			<Skeleton height="3rem" />
		</VStack>
	);
}

export function UsersPage() {
	const users = route.useLoaderData();
	const me = useSession();
	const isMobile = useIsMobile();
	const refresh = useRefresh();
	const toast = useAppToast();
	const [dialog, setDialog] = useState<UserDialogState>(null);
	usePageTitle('Users');
	const close = () => setDialog(null);

	return (
		<Layout
			height="fill"
			contentWidth={960}
			padding={isMobile ? 4 : 6}
			header={
				<LayoutHeader hasDivider>
					<HStack hAlign="between" vAlign="center" gap={3}>
						<Heading level={1}>Users</Heading>
						<Button variant="primary" size="sm" label="New user" onClick={() => setDialog({ kind: 'new' })} />
					</HStack>
				</LayoutHeader>
			}
			content={
				<LayoutContent>
					{isMobile ? (
						<UserRows users={users} meId={me?.id} open={setDialog} />
					) : (
						<UsersTable users={users} meId={me?.id} open={setDialog} />
					)}
					{dialog?.kind === 'new' ? (
						<NewUserDialog
							onClose={close}
							onCreated={async (username) => {
								toast.info(`Created ${username}`);
								await refresh();
							}}
						/>
					) : null}
					{dialog?.kind === 'tokens' ? (
						<TokensDialog
							title={`Tokens for ${dialog.user.username}`}
							source={userTokenSource(dialog.user.id)}
							onNewToken={() => setDialog({ kind: 'newToken', user: dialog.user })}
							onChanged={() => void refresh()}
							onClose={close}
						/>
					) : null}
					{dialog?.kind === 'newToken' ? (
						<NewTokenDialog
							title={`New token for ${dialog.user.username}`}
							source={userTokenSource(dialog.user.id)}
							onClose={() => {
								close();
								void refresh();
							}}
						/>
					) : null}
					{dialog?.kind === 'reset' ? (
						<ResetPasswordDialog
							user={dialog.user}
							onClose={close}
							onDone={() => toast.info(`Password reset for ${dialog.user.username}`)}
						/>
					) : null}
					{dialog?.kind === 'role' ? <RoleDialog user={dialog.user} onClose={close} onDone={refresh} /> : null}
					{dialog?.kind === 'delete' ? (
						<UserConfirmDialog
							title={`Delete ${dialog.user.username}?`}
							description="Their dirs, artifacts and tokens are deleted and every link they shared stops working. This cannot be undone."
							submitLabel="Delete user"
							destructive
							onClose={close}
							run={async () => {
								await api.deleteUser(dialog.user.id);
								toast.info(`Deleted ${dialog.user.username}`);
								await refresh();
							}}
						/>
					) : null}
				</LayoutContent>
			}
		/>
	);
}

function RoleDialog({
	user,
	onClose,
	onDone,
}: {
	user: { id: number; username: string; is_admin: boolean };
	onClose(): void;
	onDone(): Promise<void>;
}) {
	const toast = useAppToast();
	const making = !user.is_admin;
	return (
		<UserConfirmDialog
			title={making ? `Make ${user.username} an administrator?` : `Remove administrator access from ${user.username}?`}
			description={making ? 'Administrators can create users, reset passwords and mint tokens.' : 'They keep their own dirs and artifacts.'}
			submitLabel={making ? 'Make administrator' : 'Remove administrator'}
			onClose={onClose}
			run={async () => {
				await api.updateUser(user.id, { is_admin: making });
				toast.info(making ? `${user.username} is now an administrator` : `${user.username} is no longer an administrator`);
				await onDone();
			}}
		/>
	);
}
