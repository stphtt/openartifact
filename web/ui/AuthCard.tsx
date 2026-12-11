import { Card } from '@astryxdesign/core/Card';
import { Center } from '@astryxdesign/core/Center';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import type { ReactNode } from 'react';
import { Logo } from './Logo';

export function AuthCard({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
	return (
		<Center role="main" minHeight="100dvh" padding={4}>
			<Card width="100%" maxWidth="24rem" padding={6}>
				<VStack gap={5}>
					<Logo size={40} />
					<Heading level={1} type="display-3">
						{title}
					</Heading>
					{subtitle ? <Text color="secondary">{subtitle}</Text> : null}
					{children}
				</VStack>
			</Card>
		</Center>
	);
}
