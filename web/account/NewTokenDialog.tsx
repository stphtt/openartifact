import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Code } from '@astryxdesign/core/Code';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { HStack } from '@astryxdesign/core/HStack';
import { Layout, LayoutContent, LayoutFooter } from '@astryxdesign/core/Layout';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { VStack } from '@astryxdesign/core/VStack';
import { useState } from 'react';
import { errorMessage } from '../api/client';
import { useAppToast } from '../hooks/useAppToast';
import { FormDialog } from '../ui/FormDialog';
import type { TokenSource } from './tokenSource';

/** Two steps: name it, then show the token once. `onClose` runs from either step, so the owner can reload. */
export function NewTokenDialog({ title, source, onClose }: { title: string; source: TokenSource; onClose(): void }) {
	const toast = useAppToast();
	const [name, setName] = useState('');
	const [token, setToken] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);
	const [copied, setCopied] = useState(false);
	const [copyFailed, setCopyFailed] = useState(false);

	const create = async () => {
		if (busy) return;
		setBusy(true);
		setError(null);
		try {
			setToken((await source.create(name.trim() || 'token')).token);
		} catch (e) {
			setError(errorMessage(e));
		}
		setBusy(false);
	};

	const copy = async () => {
		if (token === null) return;
		try {
			await navigator.clipboard.writeText(token);
		} catch {
			setCopyFailed(true);
			return;
		}
		setCopyFailed(false);
		setCopied(true);
		toast.info('Token copied');
	};

	if (token === null) {
		return (
			<FormDialog
				title={title}
				width={480}
				error={error}
				submitLabel="Create token"
				busy={busy}
				onSubmit={() => void create()}
				onClose={onClose}
			>
				<TextInput
					label="Token name"
					placeholder="e.g. ci"
					value={name}
					onChange={setName}
					onEnter={() => void create()}
					hasAutoFocus
					isOptional
					width="100%"
				/>
			</FormDialog>
		);
	}

	return (
		<Dialog isOpen onOpenChange={() => {}} purpose="required" width={480}>
			<Layout
				header={<DialogHeader title={title} />}
				content={
					<LayoutContent>
						<VStack gap={4}>
							<Banner status="warning" title="Copy it now" description="This token is shown once and cannot be recovered." />
							{copyFailed ? (
								<Banner
									status="error"
									title="Couldn't copy to the clipboard"
									description="Select the token below and copy it manually before clicking Done."
								/>
							) : null}
							<Code style={{ wordBreak: 'break-all' }}>{token}</Code>
							<Text type="supporting">
								Use it as <Code size="inherit">Authorization: Bearer …</Code> against /api.
							</Text>
						</VStack>
					</LayoutContent>
				}
				footer={
					<LayoutFooter>
						<HStack gap={2} hAlign="end">
							<Button variant="secondary" label="Done" onClick={onClose} />
							<Button variant="primary" label={copied ? 'Copied' : 'Copy token'} onClick={() => void copy()} />
						</HStack>
					</LayoutFooter>
				}
			/>
		</Dialog>
	);
}
