import { createFileRoute, Outlet } from '@tanstack/react-router';

// Layout for everything under a dir; the dir page and (later) the artifact page render in the Outlet.
export const Route = createFileRoute('/admin/d/$dirId')({
	component: Outlet,
});
