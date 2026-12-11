import { createFileRoute, notFound } from '@tanstack/react-router';
import { ApiError, api } from '../api/client';
import { keepOnReload } from '../hooks/useDirs';
import { ArtifactPage } from '../pages/ArtifactPage';
import { ArtifactPageSkeleton } from '../pages/ArtifactPageSkeleton';
import { NotFound } from '../ui/NotFound';
import { PageError } from '../ui/PageError';

export const Route = createFileRoute('/admin/d/$dirId/a/$artifactId')({
	// Blocking, so `router.invalidate()` (useRefresh) resolves only once this page's data has reloaded too.
	// A failed reload keeps the page's data, so the preview iframe stays mounted (keepOnReload); useRefresh toasts the error.
	loader: {
		handler: async ({ params, cause }) => {
			try {
				// fetchedAt is kept with the data: a kept preview URL is as old as the load that fetched it.
				const data = await keepOnReload('artifact', params, cause, async () => ({
					artifact: await api.artifact(params.artifactId),
					fetchedAt: Date.now(),
				}));
				// The URL names the wrong dir.
				if (data.artifact.dir_id !== params.dirId) throw notFound();
				return data;
			} catch (e) {
				if (e instanceof ApiError && e.status === 404) throw notFound();
				throw e;
			}
		},
		staleReloadMode: 'blocking',
	},
	pendingComponent: ArtifactPageSkeleton,
	pendingMs: 200,
	pendingMinMs: 300,
	component: ArtifactPage,
	errorComponent: ({ error, reset }) => <PageError error={error} onRetry={reset} />,
	notFoundComponent: () => <NotFound variant="admin" />,
});
