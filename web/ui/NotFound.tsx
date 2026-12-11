import { Button } from '@astryxdesign/core/Button';
import { Center } from '@astryxdesign/core/Center';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { usePageTitle } from '../hooks/usePageTitle';

export function NotFound({ variant }: { variant: 'public' | 'admin' }) {
	usePageTitle();
	const isPublic = variant === 'public';
	return (
		<Center padding={4} minHeight={isPublic ? '100dvh' : '100%'}>
			<EmptyState
				headingLevel={1}
				title={isPublic ? '404' : 'Nothing here'}
				description={isPublic ? "This link is private or doesn't exist." : 'It may have been moved or deleted.'}
				actions={<Button variant="secondary" label={isPublic ? 'Go home' : 'Go to Home'} href={isPublic ? '/' : '/admin'} />}
			/>
		</Center>
	);
}
