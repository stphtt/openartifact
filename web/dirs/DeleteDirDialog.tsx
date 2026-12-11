import { AlertDialog } from '@astryxdesign/core/AlertDialog';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { HStack } from '@astryxdesign/core/HStack';
import { Layout, LayoutContent, LayoutFooter } from '@astryxdesign/core/Layout';
import { useState } from 'react';
import { ApiError, api, errorMessage } from '../api/client';
import { deleteConflictMessage, parseDeleteConflict, type DeleteConflict } from '../lib/dirDelete';
import type { Dir } from '../lib/types';

type Step = { kind: 'ask' } | { kind: 'confirm'; counts: DeleteConflict } | { kind: 'failed'; message: string };

/** Two-step delete: an empty dir goes at once; a 409 asks again with the counts before `?force=1`. */
export function DeleteDirDialog({ dir, onDeleted, onClose }: { dir: Dir; onDeleted(dir: Dir): Promise<void>; onClose(): void }) {
	const [step, setStep] = useState<Step>({ kind: 'ask' });
	const [busy, setBusy] = useState(false);
	const title = `Delete “${dir.name}”?`;

	const run = async (force: boolean) => {
		setBusy(true);
		try {
			await api.deleteDir(dir.id, { force });
		} catch (e) {
			setBusy(false);
			const counts = e instanceof ApiError && e.status === 409 && !force ? parseDeleteConflict(e.details) : null;
			setStep(counts ? { kind: 'confirm', counts } : { kind: 'failed', message: errorMessage(e) });
			return;
		}
		await onDeleted(dir);
		onClose();
	};

	if (step.kind === 'failed') {
		return (
			<Dialog isOpen onOpenChange={(open) => !open && onClose()} width={400}>
				<Layout
					header={<DialogHeader title={title} onOpenChange={() => onClose()} />}
					content={
						<LayoutContent>
							<Banner status="error" title={step.message} />
						</LayoutContent>
					}
					footer={
						<LayoutFooter>
							<HStack hAlign="end">
								<Button variant="secondary" label="Close" onClick={onClose} />
							</HStack>
						</LayoutFooter>
					}
				/>
			</Dialog>
		);
	}

	const confirm = step.kind === 'confirm';
	return (
		<AlertDialog
			isOpen
			onOpenChange={(open) => !open && !busy && onClose()}
			title={title}
			description={
				confirm
					? deleteConflictMessage(dir.name, step.counts)
					: 'An empty dir is removed right away. If it still holds dirs or artifacts you will be asked again before anything inside is deleted.'
			}
			actionLabel={confirm ? 'Delete all' : 'Delete dir'}
			onAction={() => void run(confirm)}
			isActionLoading={busy}
		/>
	);
}
