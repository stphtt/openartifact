import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import type { ReactNode } from 'react';
import type { AsyncResult } from '../hooks/useAsync';

/** Renders loading, an error banner with Retry, or the data. */
export function AsyncState<T>({
	state,
	loading,
	onRetry,
	errorTitle,
	children,
}: {
	state: AsyncResult<T>;
	loading: ReactNode;
	onRetry: () => void;
	errorTitle?: string;
	children: (data: T) => ReactNode;
}) {
	if (state.status === 'loading') return <>{loading}</>;
	if (state.status === 'error') {
		return (
			<Banner
				status="error"
				title={errorTitle ?? state.message}
				description={errorTitle ? state.message : undefined}
				endContent={<Button variant="secondary" size="sm" label="Retry" onClick={onRetry} />}
			/>
		);
	}
	return <>{children(state.data)}</>;
}
