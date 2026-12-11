import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { HStack } from '@astryxdesign/core/HStack';
import { Selector } from '@astryxdesign/core/Selector';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { VStack } from '@astryxdesign/core/VStack';
import { useState } from 'react';
import { api, errorMessage } from '../api/client';
import type { Artifact } from '../api/types';
import { useAppToast } from '../hooks/useAppToast';
import { useLiveAsync } from '../hooks/useLiveAsync';
import { plural } from '../lib/format';
import { alsoProtectsNote } from '../lib/sharing';
import type { Act } from './SharingPanel';

const CREATE = '__create__';

/** Pick a shared key to protect the artifact with, or create one inline and attach it. */
export function SharedKeySection({ artifact, act, busy }: { artifact: Artifact; act: Act; busy: boolean }) {
	const toast = useAppToast();
	const keys = useLiveAsync(() => api.sharedKeys(), []);
	const [pending, setPending] = useState<string | null>(null);
	const [name, setName] = useState('');
	const [password, setPassword] = useState('');

	const list = keys.state.status === 'ok' ? keys.state.data : [];
	const attached = artifact.shared_key;
	const refreshKeys = () => keys.refresh().catch(() => {});

	const attach = (id: string) => {
		const label = list.find((k) => k.id === id)?.name;
		setPending(id);
		void act(async () => {
			try {
				await api.updateArtifact(artifact.id, { visibility: 'password', shared_key_id: id });
				toast.info(`Now protected by ${label ?? 'shared key'}`);
			} finally {
				await refreshKeys();
			}
		}).then(() => setPending((p) => (p === id ? null : p)));
	};

	const pick = (value: string | null) => {
		if (value === null) return;
		if (value === CREATE) setPending(CREATE);
		else if (value === attached?.id) setPending(null);
		else attach(value);
	};

	const create = async () => {
		const keyName = name.trim();
		if (!keyName || !password || busy) return;
		const ok = await act(async () => {
			let created;
			try {
				created = await api.createSharedKey({ name: keyName, password });
			} finally {
				await refreshKeys();
			}
			try {
				await api.updateArtifact(artifact.id, { visibility: 'password', shared_key_id: created.id });
			} catch (e) {
				throw new Error(`Created ${keyName} but couldn't attach it (${errorMessage(e)}). Pick it from the list to try again.`);
			} finally {
				await refreshKeys();
			}
			toast.info(`Created ${keyName}`);
		});
		if (ok) {
			setPending(null);
			setName('');
			setPassword('');
		}
	};

	const note = attached && pending === null ? alsoProtectsNote(list.find((k) => k.id === attached.id)?.artifact_count) : null;

	return (
		<VStack gap={3}>
			{keys.state.status === 'error' ? (
				<Banner
					status="error"
					title="Couldn't load your shared keys"
					description={keys.state.message}
					endContent={<Button variant="secondary" size="sm" label="Retry" onClick={keys.reload} />}
				/>
			) : null}
			<Selector
				label="Shared key"
				placeholder="Choose a key"
				isLoading={keys.state.status === 'loading'}
				isDisabled={busy}
				value={pending ?? attached?.id}
				onChange={pick}
				width="100%"
				options={[
					...list.map((k) => ({ value: k.id, label: k.name, description: plural(k.artifact_count, 'artifact') })),
					...(list.length > 0 ? [{ type: 'divider' as const }] : []),
					{ value: CREATE, label: 'Create new shared key…' },
				]}
			/>
			{note ? <Text type="supporting">{note}</Text> : null}
			{pending === CREATE ? (
				<VStack gap={3}>
					<TextInput label="Name" value={name} onChange={setName} hasAutoFocus isRequired width="100%" />
					<TextInput
						type="password"
						label="Password"
						description="Every artifact you attach this key to opens with it."
						value={password}
						onChange={setPassword}
						onEnter={() => void create()}
						isRequired
						autoComplete="new-password"
						width="100%"
					/>
					<HStack gap={2} hAlign="end">
						<Button variant="secondary" size="sm" label="Cancel" onClick={() => setPending(null)} isDisabled={busy} />
						<Button
							variant="primary"
							size="sm"
							label="Create and attach"
							onClick={() => void create()}
							isDisabled={!name.trim() || !password}
							isLoading={busy}
						/>
					</HStack>
				</VStack>
			) : null}
		</VStack>
	);
}
