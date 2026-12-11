/** The artifact's preview. The sandbox is fixed and never includes allow-same-origin, so artifact scripts cannot reach this app. */
export function PreviewFrame({ src, title, frameKey, isMobile }: { src: string; title: string; frameKey: string; isMobile: boolean }) {
	return (
		<iframe
			key={frameKey}
			src={src}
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
