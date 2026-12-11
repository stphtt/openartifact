import { Banner } from '@astryxdesign/core/Banner';
import { Center } from '@astryxdesign/core/Center';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { Layout, LayoutContent } from '@astryxdesign/core/Layout';
import { Spinner } from '@astryxdesign/core/Spinner';
import { api } from '../api/client';
import { useLiveAsync } from '../hooks/useLiveAsync';
import { sharingSubtitle } from '../lib/sharing';
import { SharingPanel } from './SharingPanel';

/** The Sharing dialog. It fetches the artifact itself and refetches in place after every change, so the panel never unmounts. */
export function SharingDialog({
	artifactId,
	title,
	onChanged,
	onClose,
}: {
	artifactId: string;
	title: string;
	onChanged(): void | Promise<void>;
	onClose(): void;
}) {
	const { state, refresh } = useLiveAsync(() => api.artifact(artifactId), [artifactId]);
	const artifact = state.status === 'ok' ? state.data : null;

	return (
		<Dialog isOpen onOpenChange={(open) => !open && onClose()} purpose="form" width={480}>
			<Layout
				header={<DialogHeader title="Sharing" subtitle={artifact ? sharingSubtitle(artifact) : title} onOpenChange={() => onClose()} />}
				content={
					<LayoutContent>
						{artifact ? (
							<SharingPanel
								artifact={artifact}
								onChange={async () => {
									await refresh();
									await onChanged();
								}}
							/>
						) : state.status === 'error' ? (
							<Banner status="error" title={state.message} />
						) : (
							<Center padding={6} minHeight="10rem">
								<Spinner size="lg" aria-label="Loading sharing settings" />
							</Center>
						)}
					</LayoutContent>
				}
			/>
		</Dialog>
	);
}
