import { createFileRoute } from '@tanstack/react-router';
import { Unlock } from '../pages/Unlock';

export const Route = createFileRoute('/unlock/$artifactId')({
	validateSearch: (s: Record<string, unknown>): { next?: string } => (typeof s.next === 'string' ? { next: s.next } : {}),
	component: function UnlockRoute() {
		const { artifactId } = Route.useParams();
		const { next } = Route.useSearch();
		return <Unlock artifactId={artifactId} next={next} />;
	},
});
