import { useRef, useState, type ReactNode } from 'react';
import { ApiError, errorMessage } from '../api/client';
import { FormDialog } from '../ui/FormDialog';

export function ArchiveActionDialog({
	title,
	action,
	children,
	onClose,
	onConfirm,
	onStale,
}: {
	title: string;
	action: 'Archive' | 'Restore' | 'Delete';
	children: ReactNode;
	onClose(): void;
	onConfirm(): Promise<() => void | Promise<void>>;
	onStale?(message: string): void | Promise<void>;
}) {
	const submitted = useRef(false);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	async function submit() {
		if (submitted.current) return;
		submitted.current = true;
		setBusy(true);
		setError(null);
		try {
			const after = await onConfirm();
			onClose();
			await after();
		} catch (e) {
			if (onStale && e instanceof ApiError && (e.status === 404 || e.status === 409)) {
				onClose();
				await onStale(errorMessage(e));
				return;
			}
			setError(errorMessage(e));
			submitted.current = false;
			setBusy(false);
		}
	}

	return (
		<FormDialog
			title={title}
			submitLabel={action}
			destructive={action === 'Delete'}
			error={error}
			busy={busy}
			onClose={onClose}
			onSubmit={() => void submit()}
		>
			{children}
		</FormDialog>
	);
}
