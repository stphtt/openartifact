import { Button } from '@astryxdesign/core/Button';
import { HStack } from '@astryxdesign/core/HStack';
import { List, ListItem } from '@astryxdesign/core/List';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { pixel, proportional, Table } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { Timestamp } from '@astryxdesign/core/Timestamp';
import { Token } from '@astryxdesign/core/Token';
import type { UserRow } from '../api/types';
import { sqliteToIso } from '../lib/format';
import { UserAvatar } from '../ui/UserAvatar';
import { userMenuItems, type UserDialogState } from './userMenu';

type Props = { users: UserRow[]; meId: number | undefined; open: (s: UserDialogState) => void };

const roleToken = (u: UserRow) => <Token size="sm" color={u.is_admin ? 'blue' : 'gray'} label={u.is_admin ? 'Admin' : 'User'} />;

function Name({ user, isMe, hasAvatar = true }: { user: UserRow; isMe: boolean; hasAvatar?: boolean }) {
	return (
		<HStack gap={2} vAlign="center">
			{hasAvatar ? <UserAvatar username={user.username} size="xsm" /> : null}
			<Text weight={isMe ? 'medium' : undefined}>{user.username}</Text>
			{isMe ? <Token size="sm" color="green" label="You" /> : null}
		</HStack>
	);
}

export function UsersTable({ users, meId, open }: Props) {
	return (
		<Table
			data={users}
			idKey="id"
			hasHover
			columns={[
				{
					key: 'username',
					header: 'Username',
					width: proportional(2, { minWidth: 160 }),
					renderCell: (u) => <Name user={u} isMe={u.id === meId} />,
				},
				{ key: 'role', header: 'Role', width: pixel(120), renderCell: roleToken },
				{
					key: 'created',
					header: 'Created',
					width: pixel(160),
					renderCell: (u) => <Timestamp value={sqliteToIso(u.created_at)} format="date" />,
				},
				{
					key: 'actions',
					header: '',
					width: pixel(330),
					align: 'end',
					renderCell: (u) => {
						// Your own row has no menu items on desktop (see userMenuItems), so it has no menu.
						const items = userMenuItems(u, meId, open);
						return (
							<HStack gap={2} vAlign="center" hAlign="end">
								<Button variant="ghost" size="sm" label={`Tokens · ${u.token_count}`} onClick={() => open({ kind: 'tokens', user: u })} />
								<Button variant="secondary" size="sm" label="New token" onClick={() => open({ kind: 'newToken', user: u })} />
								{items.length > 0 ? <MoreMenu size="sm" label={`Actions for ${u.username}`} alignment="end" items={items} /> : null}
							</HStack>
						);
					},
				},
			]}
		/>
	);
}

/** The mobile list: the row's token buttons live in its actions menu. */
export function UserRows({ users, meId, open }: Props) {
	return (
		<List density="balanced">
			{users.map((u) => (
				<ListItem
					key={u.id}
					startContent={<UserAvatar username={u.username} size="sm" />}
					label={<Name user={u} isMe={u.id === meId} hasAvatar={false} />}
					description={
						<HStack gap={2} vAlign="center">
							{roleToken(u)}
							<Timestamp value={sqliteToIso(u.created_at)} format="date" />
						</HStack>
					}
					endContent={<MoreMenu size="lg" label={`Actions for ${u.username}`} alignment="end" items={userMenuItems(u, meId, open, true)} />}
				/>
			))}
		</List>
	);
}
