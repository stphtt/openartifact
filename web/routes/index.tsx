import { createFileRoute, redirect } from '@tanstack/react-router';

export const Route = createFileRoute('/')({
	// '/admin' is registered by a later task, so its literal is not in the generated route types yet.
	beforeLoad: () => {
		throw redirect({ to: '/admin' as '/', replace: true });
	},
});
