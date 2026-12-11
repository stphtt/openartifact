import { Button } from '@astryxdesign/core/Button';
import { Center } from '@astryxdesign/core/Center';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { errorMessage } from '../api/client';

export function RootError({ error }: { error: unknown }) {
	return (
		<Center padding={4} minHeight="100dvh">
			<EmptyState
				headingLevel={1}
				title="Something went wrong"
				description={errorMessage(error)}
				actions={<Button variant="secondary" label="Reload" onClick={() => location.reload()} />}
			/>
		</Center>
	);
}
