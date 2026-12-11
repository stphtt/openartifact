import { createFileRoute, Outlet, redirect } from '@tanstack/react-router';
import { ensureSession } from '../api/session';
import { loadDirs } from '../hooks/useDirs';
import { AdminError } from '../ui/AdminError';
import { NotFound } from '../ui/NotFound';
import { Splash } from '../ui/Splash';
import { Shell } from '../ui/Shell';

export const Route = createFileRoute('/admin')({
	beforeLoad: async ({ location }) => {
		const user = await ensureSession();
		if (!user) throw redirect({ to: '/login', search: { next: location.pathname + location.searchStr }, replace: true });
	},
	// Blocking, so `router.invalidate()` (useRefresh) resolves only after the dir list has reloaded and a failed reload can be toasted.
	loader: { handler: loadDirs, staleReloadMode: 'blocking' },
	// Show the spinner for loads slower than 200ms (the default is 1s, which leaves a blank screen), and keep it up long enough not to flash.
	pendingComponent: Splash,
	pendingMs: 200,
	pendingMinMs: 400,
	component: () => (
		<Shell>
			<Outlet />
		</Shell>
	),
	errorComponent: ({ error, reset }) => <AdminError error={error} onRetry={reset} />,
	notFoundComponent: () => <NotFound variant="admin" />,
});
