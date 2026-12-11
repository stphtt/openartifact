import { TextInput } from '@astryxdesign/core/TextInput';
import { useState } from 'react';
import { api, errorMessage } from '../api/client';
import { useAppToast } from '../hooks/useAppToast';
import { FormDialog } from '../ui/FormDialog';

export function NewSharedKeyDialog({ onCreated, onClose }: { onCreated(): void; onClose(): void }) {
	const toast = useAppToast();
	const [name, setName] = useState('');
	const [password, setPassword] = useState('');
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);

	const submit = async () => {
		if (busy) return;
		const keyName = name.trim();
		if (!keyName || !password) {
			setError('Name and password are required');
			return;
		}
		setBusy(true);
		setError(null);
		try {
			await api.createSharedKey({ name: keyName, password });
		} catch (e) {
			setError(errorMessage(e));
			setBusy(false);
			return;
		}
		toast.info(`Created ${keyName}`);
		onCreated();
		onClose();
	};

	return (
		<FormDialog
			title="New shared key"
			subtitle="Attach it to artifacts from their sharing dialog."
			error={error}
			submitLabel="Create key"
			canSubmit={Boolean(name.trim() && password)}
			busy={busy}
			onSubmit={() => void submit()}
			onClose={onClose}
		>
			<TextInput label="Name" value={name} onChange={setName} hasAutoFocus isRequired width="100%" />
			<TextInput
				type="password"
				label="Password"
				description="Every artifact you attach this key to opens with it."
				value={password}
				onChange={setPassword}
				onEnter={() => void submit()}
				isRequired
				autoComplete="new-password"
				width="100%"
			/>
		</FormDialog>
	);
}
