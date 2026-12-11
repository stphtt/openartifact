import { Center } from '@astryxdesign/core/Center';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { usePageTitle } from '../hooks/usePageTitle';

/** Shown at /admin only when the account has no Home dir; otherwise the route redirects to Home. */
export function AdminHome() {
	usePageTitle();
	return (
		<Center padding={4} minHeight="100%">
			<EmptyState
				headingLevel={1}
				title="No Home dir"
				description="Every account is seeded with one; this account has none, so there is nowhere to put an artifact."
			/>
		</Center>
	);
}
