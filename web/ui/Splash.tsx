import { Center } from '@astryxdesign/core/Center';
import { Spinner } from '@astryxdesign/core/Spinner';

/** Centered large spinner for a route that is still loading. */
export function Splash() {
	return (
		<Center minHeight="100dvh">
			<Spinner size="lg" />
		</Center>
	);
}
