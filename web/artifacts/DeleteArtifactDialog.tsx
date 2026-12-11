import { Text } from '@astryxdesign/core/Text';
import { useState } from 'react';
import { api, errorMessage } from '../api/client';
import { displayTitle } from '../lib/format';
import { FormDialog } from '../ui/FormDialog';
import type { ListArtifact } from './artifactMenu';

/** Confirm and delete. A failed request keeps the dialog open with the message in a banner. */
export function DeleteArtifactDialog({
	artifact,
	onDeleted,
	onClose,
}: {
	artifact: ListArtifact;
	onDeleted(): Promise<void>;
	onClose(): void;
}) {
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);

	const submit = async () => {
		if (busy) return;
		setBusy(true);
		setError(null);
		try {
			await api.deleteArtifact(artifact.id);
		} catch (e) {
			setError(errorMessage(e));
			setBusy(false);
			return;
		}
		await onDeleted();
		onClose();
	};

	return (
		<FormDialog
			title={`Delete “${displayTitle(artifact)}”?`}
			width={400}
			error={error}
			submitLabel="Delete"
			destructive
			busy={busy}
			onSubmit={() => void submit()}
			onClose={onClose}
		>
			<Text>The link stops working immediately. This cannot be undone.</Text>
		</FormDialog>
	);
}
