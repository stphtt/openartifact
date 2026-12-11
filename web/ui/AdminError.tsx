import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Center } from '@astryxdesign/core/Center';
import { useRouter } from '@tanstack/react-router';
import { errorMessage } from '../api/client';

/** The dir list failed to load the first time, so there is no shell to show yet. */
export function AdminError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
	const router = useRouter();
	return (
		<Center padding={4} minHeight="100dvh">
			<Banner
				status="error"
				title={errorMessage(error)}
				endContent={
					<Button
						variant="secondary"
						size="sm"
						label="Retry"
						onClick={() => {
							onRetry();
							void router.invalidate();
						}}
					/>
				}
			/>
		</Center>
	);
}
