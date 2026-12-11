import { plural } from './format';

export type DeleteConflict = { dirs: number; artifacts: number };

/** Reads the 409 body of `DELETE /api/dirs/:id` (`{error, dirs, artifacts}`); null when it does not carry both counts. */
export function parseDeleteConflict(details: unknown): DeleteConflict | null {
	if (typeof details !== 'object' || details === null) return null;
	const { dirs, artifacts } = details as { dirs?: unknown; artifacts?: unknown };
	if (typeof dirs !== 'number' || typeof artifacts !== 'number') return null;
	return { dirs, artifacts };
}

export function deleteConflictMessage(name: string, c: DeleteConflict): string {
	return `“${name}” contains ${plural(c.dirs, 'dir')} and ${plural(c.artifacts, 'artifact')}. Delete everything? Every link inside stops working immediately.`;
}
