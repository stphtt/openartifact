import { Heading } from '@astryxdesign/core/Heading';
import { Layout, LayoutContent, LayoutHeader } from '@astryxdesign/core/Layout';
import { VStack } from '@astryxdesign/core/VStack';
import { AccountSection } from '../account/AccountSection';
import { AppearanceSection } from '../account/AppearanceSection';
import { useIsMobile } from '../hooks/useIsMobile';
import { usePageTitle } from '../hooks/usePageTitle';
import { SharedKeysSection } from '../sharedKeys/SharedKeysSection';

export function SettingsPage() {
	const isMobile = useIsMobile();
	usePageTitle('Settings');
	return (
		<Layout
			height="fill"
			contentWidth={960}
			padding={isMobile ? 4 : 6}
			header={
				<LayoutHeader hasDivider>
					<Heading level={1}>Settings</Heading>
				</LayoutHeader>
			}
			content={
				<LayoutContent>
					<VStack gap={8}>
						<AccountSection />
						<AppearanceSection />
						<SharedKeysSection />
					</VStack>
				</LayoutContent>
			}
		/>
	);
}
