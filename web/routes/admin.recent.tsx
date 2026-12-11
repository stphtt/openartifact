import { createFileRoute } from '@tanstack/react-router';
import { api } from '../api/client';
import { keepOnReload } from '../hooks/useDirs';
import { DirPageSkeleton } from '../pages/DirPageSkeleton';
import { RecentPage } from '../pages/RecentPage';
import { PageError } from '../ui/PageError';

export const Route = createFileRoute('/admin/recent')({
	// A failed reload keeps the page's data; useRefresh toasts the error.
	loader: { handler: ({ cause }) => keepOnReload('recent', {}, cause, () => api.recentArtifacts()), staleReloadMode: 'blocking' },
	pendingComponent: DirPageSkeleton,
	pendingMs: 200,
	pendingMinMs: 300,
	component: RecentPage,
	errorComponent: ({ error, reset }) => <PageError error={error} onRetry={reset} />,
});
