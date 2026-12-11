import { describe, expect, it } from 'vitest';
import { MAX_BUNDLE_BYTES, MAX_HTML_BYTES, newPasswordError, passwordChangeError, replaceFileError } from './validate';

describe('replaceFileError', () => {
	it('checks type and size', () => {
		expect(replaceFileError({ name: 'x.html', size: MAX_HTML_BYTES + 1 })).toBe('A single HTML file can be at most 15 MB');
		expect(replaceFileError({ name: 'x.zip', size: MAX_BUNDLE_BYTES + 1 })).toBe('A zip bundle can be at most 50 MB');
		expect(replaceFileError({ name: 'x.zip', size: 20 * 1024 * 1024 })).toBeNull();
		expect(replaceFileError({ name: 'x.htm', size: 1 })).toBeNull();
		expect(replaceFileError({ name: 'X.HTM', size: MAX_HTML_BYTES + 1 })).toBe('A single HTML file can be at most 15 MB');
		expect(replaceFileError({ name: 'x.png', size: 1 })).toBe('Choose an .html, .htm or .zip file');
	});
});

describe('passwordChangeError', () => {
	it('validates', () => {
		expect(passwordChangeError({ current: '', next: 'abcdefgh', confirm: 'abcdefgh' })).toBe('All fields are required');
		expect(passwordChangeError({ current: 'a', next: 'short', confirm: 'short' })).toBe('New password must be at least 8 characters');
		expect(passwordChangeError({ current: 'a', next: 'abcdefgh', confirm: 'abcdefgx' })).toBe('Passwords do not match');
		expect(passwordChangeError({ current: 'a', next: 'abcdefgh', confirm: 'abcdefgh' })).toBeNull();
	});
});

describe('newPasswordError', () => {
	it('requires 8 characters', () => {
		expect(newPasswordError('')).toBe('Password must be at least 8 characters');
		expect(newPasswordError('1234567')).toBe('Password must be at least 8 characters');
		expect(newPasswordError('12345678')).toBeNull();
	});
});
