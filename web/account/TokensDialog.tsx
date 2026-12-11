import { Button } from '@astryxdesign/core/Button';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { HStack } from '@astryxdesign/core/HStack';
import { Layout, LayoutContent, LayoutFooter } from '@astryxdesign/core/Layout';
import { TokenList } from './TokenList';
import type { TokenSource } from './tokenSource';

/** A user's tokens. `New token` hands over to the owner (it closes this dialog and opens the new-token one). */
export function TokensDialog({
	title,
	source,
	onNewToken,
	onChanged,
	onClose,
}: {
	title: string;
	source: TokenSource;
	onNewToken(): void;
	onChanged(): void;
	onClose(): void;
}) {
	return (
		<Dialog isOpen onOpenChange={(open) => !open && onClose()} purpose="info" width={480}>
			<Layout
				header={
					<DialogHeader
						title={title}
						subtitle="Token values are shown once at creation and cannot be recovered."
						onOpenChange={() => onClose()}
					/>
				}
				content={
					<LayoutContent>
						<TokenList source={source} reloadKey={0} onChanged={onChanged} />
					</LayoutContent>
				}
				footer={
					<LayoutFooter>
						<HStack gap={2} hAlign="end">
							<Button variant="secondary" label="Done" onClick={onClose} />
							<Button variant="primary" label="New token" onClick={onNewToken} />
						</HStack>
					</LayoutFooter>
				}
			/>
		</Dialog>
	);
}
