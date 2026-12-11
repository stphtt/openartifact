import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
import { LayerProvider } from '@astryxdesign/core/Layer';
import { LinkProvider } from '@astryxdesign/core/Link';
import { RouterProvider } from '@tanstack/react-router';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { setUnauthorizedHandler } from './api/client';
import { setSession } from './api/session';
import { ThemeModeProvider } from './hooks/useThemeMode';
import { claimChunkReload } from './lib/storage';
import { router } from './router';
import { AppLink } from './ui/AppLink';

setUnauthorizedHandler(() => {
	if (location.pathname === '/login') return;
	setSession(null);
	void router.navigate({ to: '/login', search: { next: location.pathname + location.search + location.hash }, replace: true });
});

// After a deploy, an open tab's lazy route chunks are gone. Reload once to pick up the new bundle; a repeat within the guard
// window is left to the route's error view so a broken deploy can't loop.
window.addEventListener('vite:preloadError', (event) => {
	if (!claimChunkReload()) return;
	event.preventDefault();
	location.reload();
});

const root = document.getElementById('root');
if (!root) throw new Error('#root missing');

createRoot(root).render(
	<StrictMode>
		<ThemeModeProvider>
			<LayerProvider>
				<LinkProvider component={AppLink}>
					<RouterProvider router={router} />
				</LinkProvider>
			</LayerProvider>
		</ThemeModeProvider>
	</StrictMode>,
);
