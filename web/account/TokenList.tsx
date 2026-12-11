import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { HStack } from '@astryxdesign/core/HStack';
import { List, ListItem } from '@astryxdesign/core/List';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { Text } from '@astryxdesign/core/Text';
import { Timestamp } from '@astryxdesign/core/Timestamp';
import { VStack } from '@astryxdesign/core/VStack';
import { useState } from 'react';
import { errorMessage } from '../api/client';
import { useAppToast } from '../hooks/useAppToast';
import { useAsync } from '../hooks/useAsync';
import { sqliteToIso } from '../lib/format';
import { AsyncState } from '../ui/AsyncState';
import type { TokenSource } from './tokenSource';

/** A token list with an inline `Revoke?` confirm. `reloadKey` reloads it from outside; `onChanged` fires after a revoke. */
export function TokenList({ source, reloadKey, onChanged }: { source: TokenSource; reloadKey: number; onChanged(): void }) {
	const toast = useAppToast();
	const { state, reload } = useAsync(() => source.list(), [reloadKey]);
	const [confirming, setConfirming] = useState<number | null>(null);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const revoke = async (id: number) => {
		setBusy(true);
		setError(null);
		try {
			await source.revoke(id);
		} catch (e) {
			setError(errorMessage(e));
			setBusy(false);
			return;
		}
		setBusy(false);
		setConfirming(null);
		toast.info('Token revoked');
		reload();
		onChanged();
	};

	return (
		<VStack gap={3}>
			{error ? <Banner status="error" title={error} /> : null}
			<AsyncState
				state={state}
				onRetry={reload}
				loading={
					<VStack gap={2}>
						<Skeleton height="2.75rem" />
						<Skeleton height="2.75rem" />
					</VStack>
				}
			>
				{(tokens) =>
					tokens.length === 0 ? (
						<EmptyState isCompact title="No tokens yet" description="Bots authenticate with a token instead of a password." />
					) : (
						<List hasDividers density="compact">
							{tokens.map((t) => (
								<ListItem
									key={t.id}
									label={t.name || `Token #${t.id}`}
									description={
										<>
											Created <Timestamp value={sqliteToIso(t.created_at)} format="date_time" />
										</>
									}
									endContent={
										confirming === t.id ? (
											<HStack gap={2} vAlign="center">
												<Text type="supporting">Revoke?</Text>
												<Button
													variant="ghost"
													size="sm"
													label="Cancel"
													onClick={() => {
														setConfirming(null);
														setError(null);
													}}
													isDisabled={busy}
												/>
												<Button variant="destructive" size="sm" label="Revoke" onClick={() => void revoke(t.id)} isLoading={busy} />
											</HStack>
										) : (
											<Button
												variant="ghost"
												size="sm"
												label="Revoke"
												onClick={() => {
													setConfirming(t.id);
													setError(null);
												}}
											/>
										)
									}
								/>
							))}
						</List>
					)
				}
			</AsyncState>
		</VStack>
	);
}
