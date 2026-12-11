import { describe, expect, it } from 'vitest';
import { avatarUrl, displayTitle, formatBytes, pageTitle, plural, sqliteToIso } from './format';

describe('format', () => {
	it('formatBytes', () => {
		expect(formatBytes(512)).toBe('512 B');
		expect(formatBytes(12595)).toBe('12.3 KB');
		expect(formatBytes(1310720)).toBe('1.25 MB');
	});
	it('sqliteToIso', () => {
		expect(sqliteToIso('2026-12-11 01:04:00')).toBe('2026-12-11T01:04:00Z');
	});
	it('plural', () => {
		expect(plural(1, 'artifact')).toBe('1 artifact');
		expect(plural(3, 'artifact')).toBe('3 artifacts');
		expect(plural(0, 'dir')).toBe('0 dirs');
	});
	it('displayTitle', () => {
		expect(displayTitle({ title: '', id: 'abc' })).toBe('abc');
		expect(displayTitle({ title: 'T', id: 'abc' })).toBe('T');
	});
	it('pageTitle', () => {
		expect(pageTitle()).toBe('openartifact');
		expect(pageTitle('Q3 “draft” & more')).toBe('Q3 “draft” & more · openartifact');
	});
	it('avatarUrl', () => {
		expect(avatarUrl('a b&c')).toBe('https://api.dicebear.com/9.x/thumbs/svg?seed=a%20b%26c');
	});
});
