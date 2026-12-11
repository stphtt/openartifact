import { createFileRoute, notFound } from '@tanstack/react-router';
import { ApiError, api } from '../api/client';
import { DirPage } from '../pages/DirPage';
import { DirPageSkeleton } from '../pages/DirPageSkeleton';
import { NotFound } from '../ui/NotFound';
import { PageError } from '../ui/PageError';

export const Route = createFileRoute('/admin/d/$dirId/')({
	// Blocking, so `router.invalidate()` (useRefresh) resolves only once this page's data has reloaded too.
	loader: {
		handler: async ({ params }) => {
			try {
				return await api.dir(params.dirId);
			} catch (e) {
				if (e instanceof ApiError && e.status === 404) throw notFound();
				throw e;
			}
		},
		staleReloadMode: 'blocking',
	},
	// Shown inside the shell for slow dir loads; a refresh of an already-loaded page never shows it.
	pendingComponent: DirPageSkeleton,
	pendingMs: 200,
	pendingMinMs: 300,
	component: DirPage,
	errorComponent: ({ error, reset }) => <PageError error={error} onRetry={reset} />,
	notFoundComponent: () => <NotFound variant="admin" />,
});
