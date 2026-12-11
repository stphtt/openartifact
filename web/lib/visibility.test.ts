import { describe, expect, it } from 'vitest';
import { VISIBILITY, VISIBILITY_ORDER, copiedMessage, visibilityText } from './visibility';

describe('visibility', () => {
	it('has labels, descriptions and dots', () => {
		expect(VISIBILITY_ORDER).toEqual(['private', 'public', 'password']);
		expect(VISIBILITY.private).toEqual({ label: 'Private', description: 'Only you can open links.', dot: 'neutral' });
		expect(VISIBILITY.public).toEqual({ label: 'Public', description: 'Anyone with a link can open it.', dot: 'success' });
		expect(VISIBILITY.password).toEqual({ label: 'Password', description: 'Anyone with the link and the password.', dot: 'warning' });
	});
	it('visibilityText', () => {
		expect(visibilityText({ visibility: 'private', shared_key: { name: 'team' } })).toBe('Shared key · team');
		expect(visibilityText({ visibility: 'public', shared_key: null })).toBe('Public');
	});
	it('copiedMessage', () => {
		expect(copiedMessage('private')).toBe('Link copied — this artifact is private');
		expect(copiedMessage('public')).toBe('Link copied');
		expect(copiedMessage('password')).toBe('Link copied');
	});
});
