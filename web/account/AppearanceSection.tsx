import { Heading } from '@astryxdesign/core/Heading';
import { RadioList, RadioListItem } from '@astryxdesign/core/RadioList';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { Monitor, Moon, Sun } from 'lucide-react';
import { useThemeMode } from '../hooks/useThemeMode';
import type { ThemeMode } from '../lib/storage';

export function AppearanceSection() {
	const { mode, setMode } = useThemeMode();
	return (
		<VStack gap={3}>
			<VStack gap={1}>
				<Heading level={2}>Appearance</Heading>
				<Text type="supporting">Stored in this browser only.</Text>
			</VStack>
			<RadioList label="Theme" isLabelHidden value={mode} onChange={(v) => setMode(v as ThemeMode)}>
				<RadioListItem
					value="system"
					label="System"
					description="Follow the operating system's light or dark setting."
					startContent={<Monitor size="1rem" />}
				/>
				<RadioListItem value="light" label="Light" description="Always light." startContent={<Sun size="1rem" />} />
				<RadioListItem value="dark" label="Dark" description="Always dark." startContent={<Moon size="1rem" />} />
			</RadioList>
		</VStack>
	);
}
