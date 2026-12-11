import { TextInput } from '@astryxdesign/core/TextInput';
import { useState } from 'react';
import { errorMessage } from '../api/client';
import { FormDialog } from './FormDialog';

/** A dialog with one required text field. A failed submit shows its message in a banner and the dialog stays open. */
export function SingleFieldDialog({
	title,
	label,
	initial = '',
	submitLabel,
	onSubmit,
	onClose,
}: {
	title: string;
	label: string;
	initial?: string;
	submitLabel: string;
	onSubmit(value: string): Promise<void>;
	onClose(): void;
}) {
	const [value, setValue] = useState(initial);
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);

	const submit = async () => {
		if (busy) return;
		const trimmed = value.trim();
		if (!trimmed) {
			setError(`${label} is required`);
			return;
		}
		setBusy(true);
		setError(null);
		try {
			await onSubmit(trimmed);
		} catch (e) {
			setError(errorMessage(e));
			setBusy(false);
			return;
		}
		onClose();
	};

	return (
		<FormDialog title={title} error={error} submitLabel={submitLabel} busy={busy} onSubmit={() => void submit()} onClose={onClose}>
			<TextInput label={label} value={value} onChange={setValue} onEnter={() => void submit()} hasAutoFocus width="100%" />
		</FormDialog>
	);
}
