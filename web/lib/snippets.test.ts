import { describe, expect, it } from 'vitest';
import { profileSnippet, publishSnippet } from './snippets';

const home = { id: 'H', name: 'Home', is_home: true };
const dir = { id: 'D1', name: 'Reports “Q3”', is_home: false };

describe('publishSnippet', () => {
	it('Home, private', () => {
		const s = publishSnippet({ dir: home, visibility: 'private', password: '' });
		expect(s).toContain('"$OPENARTIFACT_URL/api/artifacts" \\');
		expect(s.split('\n')[0]).toMatch(/into your Home dir \(the default when no dir is given\)\.$/);
	});
	it('other dir, public', () => {
		const s = publishSnippet({ dir, visibility: 'public', password: '' });
		expect(s).toContain('/api/dirs/D1/artifacts?visibility=public');
		expect(s).toContain('into the dir “Reports “Q3””.');
	});
	it('password', () => {
		expect(publishSnippet({ dir: home, visibility: 'password', password: 'p&ss w#rd' })).toContain(
			'?visibility=password&password=p%26ss%20w%23rd',
		);
		expect(publishSnippet({ dir: home, visibility: 'password', password: '' })).toContain('password=<password>');
	});
	it('keeps a dir name with line breaks on its comment line', () => {
		for (const name of ['x\nrm -rf ~', 'x\r\nrm -rf ~', 'x\rrm -rf ~', 'x\u2028rm -rf ~', 'x\u2029rm -rf ~']) {
			const s = publishSnippet({ dir: { id: 'D', name, is_home: false }, visibility: 'private', password: '' });
			expect(s.split(/\r\n|[\n\r\u2028\u2029]/).some((line) => line.trimStart().startsWith('rm'))).toBe(false);
			expect(s.split('\n')[0]).toBe('# Publish an artifact to openartifact, into the dir “x rm -rf ~”.');
		}
		const s = publishSnippet({ dir: { id: 'D', name: 'a\t\u0000\u007fb', is_home: false }, visibility: 'private', password: '' });
		expect(s.split('\n')[0]).toContain('“a b”');
	});
	it('has no trailing slash on /a/<id>', () => {
		const s = publishSnippet({ dir: home, visibility: 'private', password: '' });
		expect(s).toContain('"url":"/a/<id>"');
		expect(s).toContain('$OPENARTIFACT_URL/a/<id>');
		expect(s).not.toContain('/a/<id>/');
	});
});

describe('profileSnippet', () => {
	it('admin and non-admin', () => {
		const a = profileSnippet({ origin: 'https://x.example', isAdmin: true });
		expect(a.split('\n')[0]).toBe('export OPENARTIFACT_URL="https://x.example"');
		expect(a).toContain('# bot token, minted on the Users page');
		expect(profileSnippet({ origin: 'https://x.example', isAdmin: false })).toContain('# bot token, minted in Settings');
	});
});
