import { Center } from '@astryxdesign/core/Center';
import { Spinner } from '@astryxdesign/core/Spinner';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useState } from 'react';
import { api, errorMessage } from '../api/client';
import { useAppToast } from '../hooks/useAppToast';
import { affectedSentence, type KeyChange } from '../lib/sharedKey';
import { AsyncState } from '../ui/AsyncState';
import { FormDialog } from '../ui/FormDialog';
import { KeyArtifactList } from './KeyArtifactsDialog';
import { useSharedKeyArtifacts } from './useSharedKeyArtifacts';

export function RotateOrDeleteKeyDialog({
	change,
	keyId,
	name,
	onDone,
	onClose,
}: {
	change: KeyChange;
	keyId: string;
	name: string;
	onDone(): void;
	onClose(): void;
}) {
	const toast = useAppToast();
	const { state, reload } = useSharedKeyArtifacts(keyId);
	const [password, setPassword] = useState('');
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);
	const rotating = change === 'rotate';

	const submit = async () => {
		if (busy || state.status !== 'ok' || (rotating && !password)) return;
		setBusy(true);
		setError(null);
		try {
			if (rotating) await api.updateSharedKey(keyId, { password });
			else await api.deleteSharedKey(keyId);
		} catch (e) {
			setError(errorMessage(e));
			setBusy(false);
			return;
		}
		toast.info(`${rotating ? 'Rotated' : 'Deleted'} ${name}`);
		onDone();
		onClose();
	};

	return (
		<FormDialog
			title={`${rotating ? 'Rotate' : 'Delete'} '${name}'?`}
			error={error}
			submitLabel={rotating ? 'Rotate key' : 'Delete key'}
			destructive
			canSubmit={state.status === 'ok' && (!rotating || password !== '')}
			busy={busy}
			onSubmit={() => void submit()}
			onClose={onClose}
		>
			<AsyncState
				state={state}
				onRetry={reload}
				errorTitle="Couldn't load the artifacts using this key"
				loading={
					<Center padding={4}>
						<Spinner size="md" aria-label="Loading artifacts" />
					</Center>
				}
			>
				{(artifacts) => (
					<>
						<Text>{affectedSentence(change, artifacts.length)}</Text>
						{artifacts.length > 0 ? <KeyArtifactList artifacts={artifacts} /> : null}
					</>
				)}
			</AsyncState>
			{rotating ? (
				<TextInput
					type="password"
					label="New password"
					value={password}
					onChange={setPassword}
					onEnter={() => void submit()}
					hasAutoFocus
					isRequired
					autoComplete="new-password"
					width="100%"
				/>
			) : null}
		</FormDialog>
	);
}
