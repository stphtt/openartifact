import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Center } from '@astryxdesign/core/Center';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { Spinner } from '@astryxdesign/core/Spinner';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useRouter } from '@tanstack/react-router';
import { useEffect, useState, type FormEvent } from 'react';
import { ApiError, api, errorMessage } from '../api/client';
import { ensureSession, setSession } from '../api/session';
import { useAsync } from '../hooks/useAsync';
import { usePageTitle } from '../hooks/usePageTitle';
import { isWorkerPath, safeNext } from '../lib/safeNext';
import { AsyncState } from '../ui/AsyncState';
import { AuthCard } from '../ui/AuthCard';

function Splash() {
	return (
		<Center minHeight="100dvh">
			<Spinner size="lg" />
		</Center>
	);
}

export function Login({ next: rawNext }: { next?: string }) {
	usePageTitle('Sign in');
	const router = useRouter();
	const next = safeNext(rawNext) ?? '/admin';
	const { state, reload } = useAsync(ensureSession, []);

	const go = () => {
		if (isWorkerPath(next)) location.assign(next);
		else router.history.replace(next);
	};

	const signedIn = state.status === 'ok' && state.data !== null;
	useEffect(() => {
		if (signedIn) go();
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [signedIn]);

	return (
		<AsyncState state={state} loading={<Splash />} errorTitle="Couldn't check your session" onRetry={reload}>
			{(user) => (user ? <Splash /> : <LoginForm onDone={go} />)}
		</AsyncState>
	);
}

function LoginForm({ onDone }: { onDone: () => void }) {
	const [username, setUsername] = useState('');
	const [password, setPassword] = useState('');
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);
	// Bumping the key remounts the password field, which re-focuses it (TextInput has no ref).
	const [passwordKey, setPasswordKey] = useState(0);

	const submit = async (e: FormEvent) => {
		e.preventDefault();
		setBusy(true);
		setError(null);
		try {
			setSession(await api.login(username, password));
			onDone();
		} catch (err) {
			setError(err instanceof ApiError && err.status === 401 ? 'Wrong username or password' : errorMessage(err));
			setPassword('');
			setPasswordKey((k) => k + 1);
			setBusy(false);
		}
	};

	return (
		<AuthCard title="Sign in to openartifact">
			<form onSubmit={submit}>
				<FormLayout>
					{error ? <Banner status="error" title={error} /> : null}
					<TextInput
						label="Username"
						htmlName="username"
						autoComplete="username"
						value={username}
						onChange={setUsername}
						hasAutoFocus
						isRequired
						width="100%"
					/>
					<TextInput
						key={passwordKey}
						label="Password"
						type="password"
						htmlName="password"
						autoComplete="current-password"
						value={password}
						onChange={setPassword}
						hasAutoFocus={passwordKey > 0}
						isRequired
						width="100%"
					/>
					<Button type="submit" variant="primary" label="Sign in" isLoading={busy} width="100%" />
				</FormLayout>
			</form>
		</AuthCard>
	);
}
