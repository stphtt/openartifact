import { describe, expect, it } from 'vitest';
import { affectedSentence } from './sharedKey';

describe('affectedSentence', () => {
	it('says no artifacts for either change', () => {
		expect(affectedSentence('rotate', 0)).toBe('No artifacts use this key yet.');
		expect(affectedSentence('delete', 0)).toBe('No artifacts use this key yet.');
	});
	it('singular and plural', () => {
		expect(affectedSentence('rotate', 1)).toBe('1 artifact uses this key. Everyone who unlocked any of them will need the new password.');
		expect(affectedSentence('delete', 3)).toBe("3 artifacts use this key. They'll become private until you protect them again.");
	});
});
