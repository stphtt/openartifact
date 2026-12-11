import { Button } from '@astryxdesign/core/Button';
import { CodeBlock } from '@astryxdesign/core/CodeBlock';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Layout, LayoutContent, LayoutHeader } from '@astryxdesign/core/Layout';
import { Link } from '@astryxdesign/core/Link';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { useSession } from '../api/session';
import skill from '../content/SKILL.md?raw';
import { useAppToast } from '../hooks/useAppToast';
import { useIsMobile } from '../hooks/useIsMobile';
import { usePageTitle } from '../hooks/usePageTitle';
import { profileSnippet } from '../lib/snippets';

function downloadSkill(): void {
	const url = URL.createObjectURL(new Blob([skill], { type: 'text/markdown;charset=utf-8' }));
	const a = document.createElement('a');
	a.href = url;
	a.download = 'SKILL.md';
	a.click();
	URL.revokeObjectURL(url);
}

export function AgentPage() {
	const isMobile = useIsMobile();
	const user = useSession();
	const toast = useAppToast();
	usePageTitle('For agents');
	const isAdmin = user?.is_admin === true;
	const setup = profileSnippet({ origin: location.origin, isAdmin: isAdmin });
	return (
		<Layout
			height="fill"
			contentWidth={960}
			padding={isMobile ? 4 : 6}
			header={
				<LayoutHeader hasDivider>
					<Heading level={1}>For agents</Heading>
				</LayoutHeader>
			}
			content={
				<LayoutContent>
					<VStack gap={5}>
						<VStack gap={2}>
							<Heading level={2}>Setup on your machine</Heading>
							<Text>
								The skill below refuses to run unless these two variables are set. Put them in your shell profile or the agent's
								environment.
							</Text>
							<Text type="supporting" color="secondary">
								The URL is this server. The token is a placeholder:{' '}
								{isAdmin ? (
									<>
										mint one on the{' '}
										<Link href="/admin/users" type="supporting" color="primary" hasUnderline>
											Users
										</Link>{' '}
										page
									</>
								) : (
									<>
										mint one in{' '}
										<Link href="/admin/settings" type="supporting" color="primary" hasUnderline>
											Settings
										</Link>
									</>
								)}{' '}
								— it is shown once.
							</Text>
							<CodeBlock language="bash" title="~/.profile" width="100%" code={setup} onCopy={() => toast.info('Setup copied')} />
						</VStack>
						<VStack gap={2}>
							<Heading level={2}>Skill</Heading>
							<Text>
								Paste this into an agent's context — a <Text weight="medium">SKILL.md</Text>, a system prompt, or an AGENTS.md section — and
								it can publish and update artifacts on this server by itself. It reads the server URL and token from the environment, so the
								same copy works against any openartifact instance.
							</Text>
						</VStack>
						<CodeBlock language="markdown" title="SKILL.md" isWrapped width="100%" code={skill} onCopy={() => toast.info('Skill copied')} />
						<HStack>
							<Button variant="secondary" size="sm" label="Download SKILL.md" onClick={downloadSkill} />
						</HStack>
					</VStack>
				</LayoutContent>
			}
		/>
	);
}
