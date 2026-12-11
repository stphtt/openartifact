import { FileInput } from '@astryxdesign/core/FileInput';
import { useState } from 'react';
import { api, errorMessage } from '../api/client';
import { displayTitle } from '../lib/format';
import { MAX_BUNDLE_BYTES, replaceFileError } from '../lib/validate';
import { FormDialog } from '../ui/FormDialog';
import type { ListArtifact } from './artifactMenu';

/** Replace an artifact's content with one .html (replaces index.html) or a .zip (replaces every file). Size checks run before any request. */
export function ReplaceDialog({ artifact, onReplaced, onClose }: { artifact: ListArtifact; onReplaced(): Promise<void>; onClose(): void }) {
	const [file, setFile] = useState<File | null>(null);
	const [fileError, setFileError] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);

	const choose = (value: File | File[] | null) => {
		const f = Array.isArray(value) ? (value[0] ?? null) : value;
		setFile(f);
		setFileError(f ? replaceFileError(f) : null);
		setError(null);
	};

	const submit = async () => {
		if (!file || fileError || busy) return;
		setBusy(true);
		setError(null);
		try {
			await api.replaceArtifact(artifact.id, file);
			await onReplaced();
		} catch (e) {
			setError(errorMessage(e));
			setBusy(false);
			return;
		}
		onClose();
	};

	return (
		<FormDialog
			title="Replace content"
			subtitle={`${displayTitle(artifact)} keeps its link`}
			width={460}
			error={error}
			submitLabel="Replace"
			canSubmit={file !== null && fileError === null}
			busy={busy}
			onSubmit={() => void submit()}
			onClose={onClose}
		>
			<FileInput
				mode="dropzone"
				label="HTML file or zip bundle"
				description="A zip replaces every file; a single HTML replaces only index.html. Up to 50 MB."
				accept=".html,.htm,.zip,text/html,application/zip"
				maxSize={MAX_BUNDLE_BYTES}
				value={file}
				onChange={choose}
				status={fileError ? { type: 'error', message: fileError } : undefined}
				width="100%"
			/>
		</FormDialog>
	);
}
