import { SingleFieldDialog } from '../ui/SingleFieldDialog';

/** Create (`Name`, empty) and rename (prefilled) share this dialog. */
export function NameDialog({
	title,
	initial,
	submitLabel,
	onSubmit,
	onClose,
}: {
	title: string;
	initial?: string;
	submitLabel: string;
	onSubmit(name: string): Promise<void>;
	onClose(): void;
}) {
	return <SingleFieldDialog title={title} label="Name" initial={initial} submitLabel={submitLabel} onSubmit={onSubmit} onClose={onClose} />;
}
