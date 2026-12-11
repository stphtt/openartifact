import { describe, expect, it } from 'vitest';
import { deleteConflictMessage, parseDeleteConflict } from './dirDelete';

describe('dirDelete', () => {
	it('parses the 409 body', () => {
		expect(parseDeleteConflict({ error: 'dir not empty', dirs: 2, artifacts: 1 })).toEqual({ dirs: 2, artifacts: 1 });
	});
	it('rejects bodies without both counts', () => {
		expect(parseDeleteConflict(null)).toBeNull();
		expect(parseDeleteConflict('x')).toBeNull();
		expect(parseDeleteConflict({ dirs: 1 })).toBeNull();
		expect(parseDeleteConflict({ dirs: '1', artifacts: 0 })).toBeNull();
	});
	it('words the counts with singular and plural', () => {
		expect(deleteConflictMessage('A', { dirs: 1, artifacts: 0 })).toBe(
			'“A” contains 1 dir and 0 artifacts. Delete everything? Every link inside stops working immediately.',
		);
		expect(deleteConflictMessage('A', { dirs: 3, artifacts: 1 })).toContain('3 dirs and 1 artifact.');
	});
});
