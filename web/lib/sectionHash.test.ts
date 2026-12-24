import { describe, expect, it } from 'vitest';
import { hashFromMessage, sectionHash } from './sectionHash';

describe('sectionHash', () => {
	it('keeps a plain fragment', () => {
		expect(sectionHash('#schedule')).toBe('#schedule');
		expect(sectionHash('#weekly-budget_2.a')).toBe('#weekly-budget_2.a');
		expect(sectionHash('#l%E1%BB%8Bch')).toBe('#l%E1%BB%8Bch');
	});
	it('drops everything else', () => {
		for (const bad of ['', '#', 'schedule', '#a b', '#a#b', '#"><script>', '#' + 'a'.repeat(201), null, 3]) {
			expect(sectionHash(bad)).toBe('');
		}
	});
});

describe('hashFromMessage', () => {
	it('reads the fragment from an artifact message', () => {
		expect(hashFromMessage({ type: 'openartifact:hash', hash: '#races' })).toBe('#races');
	});
	it('ignores other messages and bad fragments', () => {
		expect(hashFromMessage(null)).toBe('');
		expect(hashFromMessage('#races')).toBe('');
		expect(hashFromMessage({ type: 'other', hash: '#races' })).toBe('');
		expect(hashFromMessage({ type: 'openartifact:hash', hash: 'javascript:alert(1)' })).toBe('');
	});
});
