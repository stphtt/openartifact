import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { TextInput } from '@astryxdesign/core/TextInput';
import { VStack } from '@astryxdesign/core/VStack';
import { useState, type FormEvent } from 'react';
import { ApiError, api, errorMessage } from '../api/client';
import { useAsync } from '../hooks/useAsync';
import { usePageTitle } from '../hooks/usePageTitle';
import { safeNext } from '../lib/safeNext';
import { AuthCard } from '../ui/AuthCard';
import { NotFound } from '../ui/NotFound';

type Meta = { id: string; title: string } | 'missing';

const HEADING = 'This artifact is password-protected';

export function Unlock({ artifactId, next: rawNext }: { artifactId: string; next?: string }) {
	const { state, reload } = useAsync<Meta>(
		() =>
			api.publicArtifact(artifactId).catch((e: unknown) => {
				if (e instanceof ApiError && e.status === 404) return 'missing' as const;
				throw e;
			}),
		[artifactId],
	);
	const title = state.status === 'ok' && state.data !== 'missing' ? state.data.title : '';
	usePageTitle(title || 'Locked artifact');

	if (state.status === 'ok' && state.data === 'missing') return <NotFound variant="public" />;

	if (state.status === 'loading') {
		return (
			<AuthCard title={HEADING}>
				<VStack gap={3}>
					<Skeleton height={40} />
					<Skeleton height={40} />
				</VStack>
			</AuthCard>
		);
	}
	if (state.status === 'error') {
		return (
			<AuthCard title={HEADING}>
				<Banner status="error" title={state.message} endContent={<Button variant="secondary" size="sm" label="Retry" onClick={reload} />} />
			</AuthCard>
		);
	}
	return (
		<AuthCard title={HEADING} subtitle={title || undefined}>
			<UnlockForm artifactId={artifactId} next={safeNext(rawNext) ?? `/a/${artifactId}`} />
		</AuthCard>
	);
}

function UnlockForm({ artifactId, next }: { artifactId: string; next: string }) {
	const [password, setPassword] = useState('');
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);
	const [fieldKey, setFieldKey] = useState(0);

	const submit = async (e: FormEvent) => {
		e.preventDefault();
		setBusy(true);
		setError(null);
		try {
			await api.unlock(artifactId, password);
			location.assign(next);
		} catch (err) {
			setError(err instanceof ApiError && err.status === 401 ? 'Wrong password' : errorMessage(err));
			setPassword('');
			setFieldKey((k) => k + 1);
			setBusy(false);
		}
	};

	return (
		<form onSubmit={submit}>
			<FormLayout>
				<TextInput
					key={fieldKey}
					label="Password"
					type="password"
					htmlName="password"
					value={password}
					onChange={setPassword}
					status={error ? { type: 'error', message: error } : undefined}
					hasAutoFocus
					isRequired
					width="100%"
				/>
				<Button type="submit" variant="primary" label="Unlock" isLoading={busy} width="100%" />
			</FormLayout>
		</form>
	);
}
