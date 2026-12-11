import { Link } from '@tanstack/react-router';
import type { ComponentPropsWithoutRef } from 'react';
import { isWorkerPath } from '../lib/safeNext';

/** Plain anchor for Worker-served paths and external URLs (full page load); the router's Link for SPA paths. */
export function AppLink({ href, children, ...rest }: ComponentPropsWithoutRef<'a'>) {
	if (href === undefined || !href.startsWith('/') || isWorkerPath(href)) {
		return (
			<a href={href} {...rest}>
				{children}
			</a>
		);
	}
	return (
		<Link to={href as '/'} activeOptions={{ exact: true }} {...(rest as object)}>
			{children}
		</Link>
	);
}
