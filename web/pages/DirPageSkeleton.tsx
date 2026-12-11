import { Skeleton } from '@astryxdesign/core/Skeleton';
import { VStack } from '@astryxdesign/core/VStack';

export function DirPageSkeleton() {
	return (
		<VStack gap={4} padding={6}>
			<Skeleton width="30%" height="2rem" />
			<Skeleton height="3.5rem" />
			<Skeleton height="12rem" />
		</VStack>
	);
}
