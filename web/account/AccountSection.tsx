import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { useState } from 'react';
import { useSession } from '../api/session';
import { UserAvatar } from '../ui/UserAvatar';
import { ChangePasswordDialog } from './ChangePasswordDialog';
import { NewTokenDialog } from './NewTokenDialog';
import { TokenList } from './TokenList';
import { myTokenSource } from './tokenSource';

export function AccountSection() {
	const me = useSession();
	const [dialog, setDialog] = useState<'password' | 'token' | null>(null);
	const [reloadKey, setReloadKey] = useState(0);

	return (
		<VStack gap={4}>
			<Heading level={2}>Account</Heading>
			{me ? (
				<HStack hAlign="between" vAlign="center" gap={3}>
					<HStack gap={3} vAlign="center">
						<UserAvatar username={me.username} size="sm" />
						<VStack>
							<Text weight="medium">{me.username}</Text>
							<Text type="supporting">{me.is_admin ? 'Administrator' : 'Member'}</Text>
						</VStack>
					</HStack>
					<Button variant="secondary" size="sm" label="Change password" onClick={() => setDialog('password')} />
				</HStack>
			) : null}
			<VStack gap={3}>
				<HStack hAlign="between" vAlign="start" gap={3}>
					<VStack gap={1}>
						<Heading level={3}>Your tokens</Heading>
						<Text type="supporting">Bots and scripts authenticate with a token instead of your password. Token values are shown once.</Text>
					</VStack>
					<Button variant="primary" size="sm" label="New token" style={{ flexShrink: 0 }} onClick={() => setDialog('token')} />
				</HStack>
				<TokenList source={myTokenSource} reloadKey={reloadKey} onChanged={() => {}} />
			</VStack>
			{dialog === 'password' ? <ChangePasswordDialog onClose={() => setDialog(null)} /> : null}
			{dialog === 'token' ? (
				<NewTokenDialog
					title="New token"
					source={myTokenSource}
					onClose={() => {
						setDialog(null);
						setReloadKey((n) => n + 1);
					}}
				/>
			) : null}
		</VStack>
	);
}
