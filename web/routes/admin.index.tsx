import { createFileRoute, redirect } from '@tanstack/react-router';
import { AdminHome } from '../pages/AdminHome';

export const Route = createFileRoute('/admin/')({
	loader: async ({ parentMatchPromise }) => {
		const parent = await parentMatchPromise;
		const home = parent.loaderData?.find((d) => d.is_home);
		if (home) throw redirect({ to: '/admin/d/$dirId', params: { dirId: home.id }, replace: true });
	},
	component: AdminHome,
});
