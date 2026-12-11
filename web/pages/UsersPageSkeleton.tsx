import { Skeleton } from '@astryxdesign/core/Skeleton';
import { VStack } from '@astryxdesign/core/VStack';

export function UsersPageSkeleton() {
	return (
		<VStack gap={4} padding={6}>
			<Skeleton width="30%" height="2rem" />
			<Skeleton height="3rem" />
			<Skeleton height="3rem" />
		</VStack>
	);
}
