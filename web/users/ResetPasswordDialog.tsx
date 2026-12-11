import { TextInput } from '@astryxdesign/core/TextInput';
import { useState } from 'react';
import { api, errorMessage } from '../api/client';
import type { UserRow } from '../api/types';
import { newPasswordError } from '../lib/validate';
import { FormDialog } from '../ui/FormDialog';

export function ResetPasswordDialog({ user, onDone, onClose }: { user: UserRow; onDone(): void; onClose(): void }) {
	const [password, setPassword] = useState('');
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);

	const submit = async () => {
		if (busy) return;
		const invalid = newPasswordError(password);
		if (invalid) {
			setError(invalid);
			return;
		}
		setBusy(true);
		setError(null);
		try {
			await api.updateUser(user.id, { password });
		} catch (e) {
			setError(errorMessage(e));
			setBusy(false);
			return;
		}
		onDone();
		onClose();
	};

	return (
		<FormDialog
			title={`Reset password for ${user.username}`}
			error={error}
			submitLabel="Reset password"
			busy={busy}
			onSubmit={() => void submit()}
			onClose={onClose}
		>
			<TextInput
				type="password"
				label="New password"
				description="They are signed out everywhere and must use the new password."
				value={password}
				onChange={setPassword}
				onEnter={() => void submit()}
				hasAutoFocus
				isRequired
				autoComplete="new-password"
				width="100%"
			/>
		</FormDialog>
	);
}
