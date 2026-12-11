import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { HStack } from '@astryxdesign/core/HStack';
import { Layout, LayoutContent, LayoutFooter } from '@astryxdesign/core/Layout';
import { VStack } from '@astryxdesign/core/VStack';
import type { ReactNode } from 'react';

/**
 * A modal form: header, body (with an error banner above it), and Cancel / submit footer.
 * Mount it only while it is open; closing is the owner's job (`onClose`).
 */
export function FormDialog({
	title,
	subtitle,
	width = 440,
	error,
	submitLabel,
	canSubmit = true,
	busy = false,
	destructive = false,
	onSubmit,
	onClose,
	children,
}: {
	title: ReactNode;
	subtitle?: ReactNode;
	width?: number;
	error?: string | null;
	submitLabel: string;
	canSubmit?: boolean;
	busy?: boolean;
	destructive?: boolean;
	onSubmit(): void;
	onClose(): void;
	children: ReactNode;
}) {
	return (
		<Dialog isOpen onOpenChange={(open) => !open && !busy && onClose()} purpose="form" width={width}>
			<Layout
				header={<DialogHeader title={title} subtitle={subtitle} onOpenChange={() => !busy && onClose()} />}
				content={
					<LayoutContent>
						<VStack gap={4}>
							{error ? <Banner status="error" title={error} /> : null}
							{children}
						</VStack>
					</LayoutContent>
				}
				footer={
					<LayoutFooter>
						<HStack gap={2} hAlign="end">
							<Button variant="secondary" label="Cancel" onClick={onClose} isDisabled={busy} />
							<Button
								variant={destructive ? 'destructive' : 'primary'}
								label={submitLabel}
								onClick={onSubmit}
								isLoading={busy}
								isDisabled={!canSubmit}
							/>
						</HStack>
					</LayoutFooter>
				}
			/>
		</Dialog>
	);
}
