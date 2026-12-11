import { createFileRoute, Outlet, redirect } from '@tanstack/react-router';
import { ensureSession } from '../api/session';
import { loadDirs } from '../hooks/useDirs';
import { AdminError } from '../ui/AdminError';
import { NotFound } from '../ui/NotFound';
import { Shell } from '../ui/Shell';

export const Route = createFileRoute('/admin')({
	beforeLoad: async ({ location }) => {
		const user = await ensureSession();
		if (!user) throw redirect({ to: '/login', search: { next: location.pathname + location.searchStr }, replace: true });
	},
	loader: loadDirs,
	component: () => (
		<Shell>
			<Outlet />
		</Shell>
	),
	errorComponent: ({ error, reset }) => <AdminError error={error} onRetry={reset} />,
	notFoundComponent: () => <NotFound variant="admin" />,
});
