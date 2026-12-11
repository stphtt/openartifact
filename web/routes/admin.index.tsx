import { createFileRoute, redirect } from '@tanstack/react-router';
import { AdminHome } from '../pages/AdminHome';

export const Route = createFileRoute('/admin/')({
	loader: async ({ parentMatchPromise }) => {
		const parent = await parentMatchPromise;
		const home = parent.loaderData?.find((d) => d.is_home);
		// '/admin/d/$dirId' is registered by a later task, so its literal is not in the generated route types yet.
		if (home) throw redirect({ to: `/admin/d/${home.id}` as '/', replace: true });
	},
	component: AdminHome,
});
