import { useEffect, useRef } from 'react';
import { hashFromMessage, sectionHash } from '../lib/sectionHash';

/**
 * The artifact's preview. The sandbox is fixed and never includes allow-same-origin, so artifact scripts cannot reach this app.
 * The page's #section is passed into the frame's src, and a section the artifact reports back replaces the page's, so a reload lands on the same heading.
 */
export function PreviewFrame({ src, title, frameKey, isMobile }: { src: string; title: string; frameKey: string; isMobile: boolean }) {
	const ref = useRef<HTMLIFrameElement>(null);

	useEffect(() => {
		const onMessage = (e: MessageEvent) => {
			if (e.source !== ref.current?.contentWindow) return;
			const hash = hashFromMessage(e.data);
			if (hash && hash !== window.location.hash) window.history.replaceState(window.history.state, '', hash);
		};
		window.addEventListener('message', onMessage);
		return () => window.removeEventListener('message', onMessage);
	}, []);

	return (
		<iframe
			ref={ref}
			key={frameKey}
			src={src + sectionHash(window.location.hash)}
			title={title}
			sandbox="allow-scripts allow-forms allow-popups"
			style={{
				display: 'block',
				width: '100%',
				height: '100%',
				minHeight: '20rem',
				border: 0,
				background: 'var(--color-background-surface)',
				paddingBottom: isMobile ? 'env(safe-area-inset-bottom)' : undefined,
			}}
		/>
	);
}
