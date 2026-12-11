import { Switch } from '@astryxdesign/core/Switch';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useState } from 'react';
import { api, errorMessage } from '../api/client';
import { FormDialog } from '../ui/FormDialog';

export function NewUserDialog({ onCreated, onClose }: { onCreated(username: string): Promise<void>; onClose(): void }) {
	const [username, setUsername] = useState('');
	const [password, setPassword] = useState('');
	const [isAdmin, setIsAdmin] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);

	const submit = async () => {
		if (busy) return;
		const name = username.trim();
		if (!name || !password) {
			setError('Username and password are required');
			return;
		}
		setBusy(true);
		setError(null);
		try {
			await api.createUser({ username: name, password, is_admin: isAdmin });
		} catch (e) {
			setError(errorMessage(e));
			setBusy(false);
			return;
		}
		await onCreated(name);
		onClose();
	};

	return (
		<FormDialog
			title="New user"
			subtitle="Bots are ordinary users; give them a token afterwards."
			error={error}
			submitLabel="Create user"
			busy={busy}
			onSubmit={() => void submit()}
			onClose={onClose}
		>
			<TextInput label="Username" value={username} onChange={setUsername} hasAutoFocus isRequired autoComplete="off" width="100%" />
			<TextInput
				type="password"
				label="Password"
				value={password}
				onChange={setPassword}
				onEnter={() => void submit()}
				isRequired
				autoComplete="new-password"
				width="100%"
			/>
			<Switch
				label="Administrator"
				description="Can create users and mint bot tokens. Their own dirs stay private like everyone else's."
				value={isAdmin}
				onChange={setIsAdmin}
			/>
		</FormDialog>
	);
}
