import { Button } from '@astryxdesign/core/Button';
import { CodeBlock } from '@astryxdesign/core/CodeBlock';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { HStack } from '@astryxdesign/core/HStack';
import { Layout, LayoutContent, LayoutFooter } from '@astryxdesign/core/Layout';
import { Link } from '@astryxdesign/core/Link';
import { RadioList, RadioListItem } from '@astryxdesign/core/RadioList';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { VStack } from '@astryxdesign/core/VStack';
import { useState } from 'react';
import { useSession } from '../api/session';
import { useAppToast } from '../hooks/useAppToast';
import { publishSnippet } from '../lib/snippets';
import type { Dir, Visibility } from '../lib/types';
import { VISIBILITY, VISIBILITY_ORDER } from '../lib/visibility';

/** Publish instructions for an agent, generated live from the chosen visibility. There is no upload here and no request. */
export function AddArtifactDialog({ dir, onClose }: { dir: Dir; onClose(): void }) {
	const toast = useAppToast();
	const user = useSession();
	const [visibility, setVisibility] = useState<Visibility>('private');
	const [password, setPassword] = useState('');

	return (
		<Dialog isOpen onOpenChange={(open) => !open && onClose()} purpose="info" width={720}>
			<Layout
				header={
					<DialogHeader
						title="Add an artifact"
						subtitle={`Give these instructions to an agent to publish into “${dir.name}”.`}
						onOpenChange={() => onClose()}
					/>
				}
				content={
					<LayoutContent>
						<VStack gap={4}>
							<RadioList label="Visibility" size="sm" value={visibility} onChange={(v) => setVisibility(v as Visibility)}>
								{VISIBILITY_ORDER.map((v) => (
									<RadioListItem key={v} value={v} label={VISIBILITY[v].label} description={VISIBILITY[v].description} />
								))}
							</RadioList>
							{visibility === 'password' ? (
								<TextInput
									label="Password"
									description="Written into the snippet in clear; the server rejects password visibility without one. You can rotate it later from the artifact page."
									value={password}
									onChange={setPassword}
									hasAutoFocus
									isRequired
									autoComplete="off"
									width="100%"
								/>
							) : null}
							<CodeBlock
								language="bash"
								title="publish.sh"
								isWrapped
								width="100%"
								code={publishSnippet({ dir, visibility, password })}
								onCopy={() => toast.info('Instructions copied')}
							/>
							<Text type="supporting" color="secondary">
								Server URL and token come from the environment — set them up on the{' '}
								<Link href="/admin/agent" type="supporting" color="primary" hasUnderline>
									For agents
								</Link>{' '}
								page.{' '}
								{user?.is_admin ? (
									<>
										Mint a token on the{' '}
										<Link href="/admin/users" type="supporting" color="primary" hasUnderline>
											Users
										</Link>{' '}
										page; it is shown once.
									</>
								) : (
									<>
										Mint a bot token in{' '}
										<Link href="/admin/settings" type="supporting" color="primary" hasUnderline>
											Settings
										</Link>
										; it is shown once.
									</>
								)}
							</Text>
						</VStack>
					</LayoutContent>
				}
				footer={
					<LayoutFooter>
						<HStack hAlign="end">
							<Button variant="secondary" label="Done" onClick={onClose} />
						</HStack>
					</LayoutFooter>
				}
			/>
		</Dialog>
	);
}
