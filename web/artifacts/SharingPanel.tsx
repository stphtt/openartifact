import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Code } from '@astryxdesign/core/Code';
import { HStack } from '@astryxdesign/core/HStack';
import { RadioList, RadioListItem } from '@astryxdesign/core/RadioList';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { useState } from 'react';
import { api, errorMessage } from '../api/client';
import type { Artifact } from '../api/types';
import { useAppToast } from '../hooks/useAppToast';
import type { Visibility } from '../lib/types';
import { VISIBILITY, VISIBILITY_ORDER } from '../lib/visibility';
import { OneOffPasswordForm } from './OneOffPasswordForm';
import { SharedKeySection } from './SharedKeySection';
import { useCopyLink } from './useCopyLink';

/** Runs one change: busy flag, error banner, and (on success) a refetch of the artifact. Returns whether it succeeded. */
export type Act = (fn: () => Promise<void>) => Promise<boolean>;

/** Visibility, protection and link for one artifact. `onChange` refetches in place; this panel is never remounted by a change. */
export function SharingPanel({ artifact, onChange }: { artifact: Artifact; onChange(): Promise<void> }) {
	const toast = useAppToast();
	const copy = useCopyLink();
	const [pending, setPending] = useState<Visibility | null>(null);
	const [mode, setMode] = useState<'oneoff' | 'shared' | null>(null);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const shown = pending ?? artifact.visibility;
	const protection = mode ?? (artifact.shared_key ? 'shared' : 'oneoff');
	const url = `${location.origin}/a/${artifact.id}`;

	const act: Act = async (fn) => {
		setBusy(true);
		setError(null);
		try {
			await fn();
			await onChange();
			return true;
		} catch (e) {
			setError(errorMessage(e));
			return false;
		} finally {
			setBusy(false);
		}
	};

	const choose = async (v: string) => {
		const next = v as Visibility;
		if (next === artifact.visibility) {
			setPending(null);
			return;
		}
		if (next === 'password') {
			setPending('password');
			return;
		}
		setPending(next);
		await act(async () => {
			await api.updateArtifact(artifact.id, { visibility: next });
			toast.info(next === 'public' ? 'Now public' : 'Now private');
		});
		setPending(null);
	};

	return (
		<VStack gap={4}>
			{error ? <Banner status="error" title={error} /> : null}
			<SegmentedControl label="Visibility" value={shown} onChange={(v) => void choose(v)} isDisabled={busy} layout="fill">
				{VISIBILITY_ORDER.map((v) => (
					<SegmentedControlItem key={v} value={v} label={VISIBILITY[v].label} />
				))}
			</SegmentedControl>
			{shown === 'password' ? (
				<VStack gap={3}>
					<RadioList label="Protection" isLabelHidden size="sm" value={protection} onChange={(v) => setMode(v as 'oneoff' | 'shared')}>
						<RadioListItem value="oneoff" label="One-off password" description="Only this artifact uses it." />
						<RadioListItem
							value="shared"
							label="Shared key"
							description="A named password reused across artifacts. Rotate it once in Settings."
						/>
					</RadioList>
					{protection === 'oneoff' ? (
						<OneOffPasswordForm
							key="oneoff"
							artifact={artifact}
							act={act}
							busy={busy}
							onCancel={artifact.visibility === 'password' ? undefined : () => setPending(null)}
						/>
					) : (
						<SharedKeySection key="shared" artifact={artifact} act={act} busy={busy} />
					)}
				</VStack>
			) : null}
			{artifact.visibility === 'private' ? (
				<Text type="supporting">Switch to Public or Password to hand out the link.</Text>
			) : (
				<HStack gap={2} vAlign="center" hAlign="between" wrap="wrap">
					<Code style={{ wordBreak: 'break-all' }}>{url}</Code>
					<Button variant="secondary" size="sm" label="Copy link" style={{ flexShrink: 0 }} onClick={() => void copy(artifact)} />
				</HStack>
			)}
		</VStack>
	);
}
