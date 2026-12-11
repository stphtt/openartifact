import { createFileRoute } from '@tanstack/react-router';
import { Login } from '../pages/Login';

export const Route = createFileRoute('/login')({
	validateSearch: (s: Record<string, unknown>): { next?: string } => (typeof s.next === 'string' ? { next: s.next } : {}),
	component: function LoginRoute() {
		const { next } = Route.useSearch();
		return <Login next={next} />;
	},
});
