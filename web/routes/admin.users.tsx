import { createFileRoute, notFound } from '@tanstack/react-router';
import { api } from '../api/client';
import { ensureSession } from '../api/session';
import { UsersPage } from '../pages/UsersPage';
import { UsersPageSkeleton } from '../pages/UsersPageSkeleton';
import { NotFound } from '../ui/NotFound';
import { PageError } from '../ui/PageError';

export const Route = createFileRoute('/admin/users')({
	// Non-admins get the admin NotFound, and the users loader never runs for them.
	beforeLoad: async () => {
		const user = await ensureSession();
		if (!user?.is_admin) throw notFound();
	},
	loader: { handler: () => api.users(), staleReloadMode: 'blocking' },
	pendingComponent: UsersPageSkeleton,
	pendingMs: 200,
	pendingMinMs: 300,
	component: UsersPage,
	errorComponent: ({ error, reset }) => <PageError error={error} onRetry={reset} />,
	notFoundComponent: () => <NotFound variant="admin" />,
});
