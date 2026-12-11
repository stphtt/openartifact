import { createFileRoute, notFound } from '@tanstack/react-router';
import { ApiError, api } from '../api/client';
import { ArtifactPage } from '../pages/ArtifactPage';
import { ArtifactPageSkeleton } from '../pages/ArtifactPageSkeleton';
import { NotFound } from '../ui/NotFound';
import { PageError } from '../ui/PageError';

export const Route = createFileRoute('/admin/d/$dirId/a/$artifactId')({
	// Blocking, so `router.invalidate()` (useRefresh) resolves only once this page's data has reloaded too.
	loader: {
		handler: async ({ params }) => {
			try {
				const artifact = await api.artifact(params.artifactId);
				// The URL names the wrong dir.
				if (artifact.dir_id !== params.dirId) throw notFound();
				return { artifact, fetchedAt: Date.now() };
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
