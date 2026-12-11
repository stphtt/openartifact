import { Text } from '@astryxdesign/core/Text';
import { useState } from 'react';
import { errorMessage } from '../api/client';
import { FormDialog } from '../ui/FormDialog';

/** Confirm a user action. A failed request keeps the dialog open with the message in a banner. */
export function UserConfirmDialog({
	title,
	description,
	submitLabel,
	destructive = false,
	run,
	onClose,
}: {
	title: string;
	description: string;
	submitLabel: string;
	destructive?: boolean;
	run(): Promise<void>;
	onClose(): void;
}) {
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);

	const submit = async () => {
		if (busy) return;
		setBusy(true);
		setError(null);
		try {
			await run();
		} catch (e) {
			setError(errorMessage(e));
			setBusy(false);
			return;
		}
		onClose();
	};

	return (
		<FormDialog
			title={title}
			width={400}
			error={error}
			submitLabel={submitLabel}
			destructive={destructive}
			busy={busy}
			onSubmit={() => void submit()}
			onClose={onClose}
		>
			<Text>{description}</Text>
		</FormDialog>
	);
}
