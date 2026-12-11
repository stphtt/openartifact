import { plural } from './format';

export type KeyChange = 'rotate' | 'delete';

/** The sentence a rotate or delete dialog shows above the affected artifacts. */
export function affectedSentence(change: KeyChange, count: number): string {
	if (count === 0) return 'No artifacts use this key yet.';
	const uses = count === 1 ? '1 artifact uses this key.' : `${plural(count, 'artifact')} use this key.`;
	return `${uses} ${change === 'rotate' ? 'Everyone who unlocked any of them will need the new password.' : "They'll become private until you protect them again."}`;
}
