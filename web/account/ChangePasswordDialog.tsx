import { TextInput } from '@astryxdesign/core/TextInput';
import { useState } from 'react';
import { api, ApiError, errorMessage, WRONG_PASSWORD } from '../api/client';
import { useAppToast } from '../hooks/useAppToast';
import { passwordChangeError } from '../lib/validate';
import { FormDialog } from '../ui/FormDialog';

export function ChangePasswordDialog({ onClose }: { onClose(): void }) {
	const toast = useAppToast();
	const [current, setCurrent] = useState('');
	const [next, setNext] = useState('');
	const [confirm, setConfirm] = useState('');
	const [error, setError] = useState<string | null>(null);
	const [wrongCurrent, setWrongCurrent] = useState(false);
	const [busy, setBusy] = useState(false);

	const submit = async () => {
		if (busy) return;
		const invalid = passwordChangeError({ current, next, confirm });
		setWrongCurrent(false);
		if (invalid) {
			setError(invalid);
			return;
		}
		setBusy(true);
		setError(null);
		try {
			await api.changePassword({ current_password: current, new_password: next });
		} catch (e) {
			// Only the wrong-password 401 is ours; any other 401 (expired session) is already redirecting to /login.
			if (e instanceof ApiError && e.status === 401) {
				if (e.message === WRONG_PASSWORD) setWrongCurrent(true);
			} else setError(errorMessage(e));
			setBusy(false);
			return;
		}
		toast.info('Password changed — other devices were signed out');
		onClose();
	};

	return (
		<FormDialog
			title="Change password"
			error={error}
			submitLabel="Change password"
			busy={busy}
			onSubmit={() => void submit()}
			onClose={onClose}
		>
			<TextInput
				type="password"
				label="Current password"
				value={current}
				onChange={(v) => {
					setCurrent(v);
					setWrongCurrent(false);
				}}
				onEnter={() => void submit()}
				hasAutoFocus
				isRequired
				autoComplete="current-password"
				statusVariant="detached"
				status={wrongCurrent ? { type: 'error', message: 'Wrong password' } : undefined}
				width="100%"
			/>
			<TextInput
				type="password"
				label="New password"
				value={next}
				onChange={setNext}
				onEnter={() => void submit()}
				isRequired
				autoComplete="new-password"
				width="100%"
			/>
			<TextInput
				type="password"
				label="Confirm new password"
				value={confirm}
				onChange={setConfirm}
				onEnter={() => void submit()}
				isRequired
				autoComplete="new-password"
				width="100%"
			/>
		</FormDialog>
	);
}
