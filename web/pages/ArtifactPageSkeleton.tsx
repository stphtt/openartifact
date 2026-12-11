import { Heading } from '@astryxdesign/core/Heading';
import { Layout, LayoutContent, LayoutHeader } from '@astryxdesign/core/Layout';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { VStack } from '@astryxdesign/core/VStack';

export function ArtifactPageSkeleton() {
	return (
		<Layout
			height="fill"
			padding={0}
			header={
				<LayoutHeader hasDivider>
					<VStack gap={2}>
						<Heading level={4} accessibilityLevel={1}>
							…
						</Heading>
						<Skeleton width={180} height={16} />
					</VStack>
				</LayoutHeader>
			}
			content={
				<LayoutContent padding={0} isScrollable={false}>
					<Skeleton height="100%" radius="none" />
				</LayoutContent>
			}
		/>
	);
}
