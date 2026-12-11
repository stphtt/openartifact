import { Avatar } from '@astryxdesign/core/Avatar';
import { avatarUrl } from '../lib/format';

export function UserAvatar({ username, size }: { username: string; size: 'xsm' | 'sm' }) {
	return <Avatar src={avatarUrl(username)} name={username} size={size} tooltip={false} />;
}
