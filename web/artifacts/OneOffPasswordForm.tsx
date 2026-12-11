import { Button } from '@astryxdesign/core/Button';
import { HStack } from '@astryxdesign/core/HStack';
import { TextInput } from '@astryxdesign/core/TextInput';
import { VStack } from '@astryxdesign/core/VStack';
import { useState } from 'react';
import { api } from '../api/client';
import type { Artifact } from '../api/types';
import { useAppToast } from '../hooks/useAppToast';
import { oneOffCopy } from '../lib/sharing';
import type { Act } from './SharingPanel';

/** Set or rotate the artifact's own password. `onCancel` is given only while the artifact is not yet password-protected. */
export function OneOffPasswordForm({
	artifact,
	act,
	busy,
	onCancel,
}: {
	artifact: Artifact;
	act: Act;
	busy: boolean;
	onCancel?: () => void;
}) {
	const toast = useAppToast();
	const [password, setPassword] = useState('');
	const copy = oneOffCopy(artifact);

	const submit = async () => {
		if (!password || busy) return;
		const ok = await act(async () => {
			await api.updateArtifact(artifact.id, { visibility: 'password', password });
			toast.info(copy.toast);
		});
		if (ok) setPassword('');
	};

	return (
		<VStack gap={3}>
			<TextInput
				type="password"
				label={copy.label}
				description={copy.description}
				value={password}
				onChange={setPassword}
				onEnter={() => void submit()}
				hasAutoFocus={artifact.visibility !== 'password'}
				isRequired
				autoComplete="new-password"
				width="100%"
			/>
			<HStack gap={2} hAlign="end">
				{onCancel ? <Button variant="secondary" size="sm" label="Cancel" onClick={onCancel} isDisabled={busy} /> : null}
				<Button variant="primary" size="sm" label={copy.submit} onClick={() => void submit()} isDisabled={!password} isLoading={busy} />
			</HStack>
		</VStack>
	);
}
