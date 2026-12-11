import { createRootRoute, Outlet } from '@tanstack/react-router';
import { NotFound } from '../ui/NotFound';
import { RootError } from '../ui/RootError';

export const Route = createRootRoute({
	component: Outlet,
	errorComponent: ({ error }) => <RootError error={error} />,
	notFoundComponent: () => <NotFound variant="public" />,
});
