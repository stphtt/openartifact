import { createFileRoute } from '@tanstack/react-router';
import { api } from '../api/client';
import { keepOnReload } from '../hooks/useDirs';
import { DirPageSkeleton } from '../pages/DirPageSkeleton';
import { ArchivePage } from '../pages/ArchivePage';
import { PageError } from '../ui/PageError';

export const Route = createFileRoute('/admin/archive')({
	// A failed reload keeps the page's data; useRefresh toasts the error.
	loader: { handler: ({ cause }) => keepOnReload('archive', {}, cause, () => api.archivedArtifacts()), staleReloadMode: 'blocking' },
	pendingComponent: DirPageSkeleton,
	pendingMs: 200,
	pendingMinMs: 300,
	component: ArchivePage,
	errorComponent: ({ error, reset }) => <PageError error={error} onRetry={reset} />,
});
