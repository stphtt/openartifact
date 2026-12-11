import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Center } from '@astryxdesign/core/Center';
import { useRouter } from '@tanstack/react-router';
import { errorMessage } from '../api/client';

/** A page's own load failed; the shell stays up and Retry reloads the route. */
export function PageError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
	const router = useRouter();
	return (
		<Center padding={4} minHeight="100%">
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
