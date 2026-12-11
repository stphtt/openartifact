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
import { router } from './router';
import { AppLink } from './ui/AppLink';

setUnauthorizedHandler(() => {
	if (location.pathname === '/login') return;
	setSession(null);
	void router.navigate({ to: '/login', search: { next: location.pathname + location.search + location.hash }, replace: true });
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
