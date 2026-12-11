import { describe, expect, it } from 'vitest';
import { alsoProtectsNote, hasOwnPassword, oneOffCopy, sharingSubtitle } from './sharing';

const priv = { visibility: 'private', shared_key: null } as const;
const keyed = { visibility: 'password', shared_key: { id: 'k', name: 'team' } } as const;
const own = { visibility: 'password', shared_key: null } as const;

describe('sharing', () => {
	it('subtitle', () => {
		expect(sharingSubtitle(priv)).toBe('Private · Only you can open links.');
		expect(sharingSubtitle(keyed)).toBe('Shared key · team');
	});
	it('hasOwnPassword', () => {
		expect(hasOwnPassword(own)).toBe(true);
		expect(hasOwnPassword(keyed)).toBe(false);
		expect(hasOwnPassword(priv)).toBe(false);
	});
	it('alsoProtectsNote is hidden for 0 others', () => {
		expect(alsoProtectsNote(undefined)).toBeNull();
		expect(alsoProtectsNote(0)).toBeNull();
		expect(alsoProtectsNote(1)).toBeNull();
		expect(alsoProtectsNote(2)).toMatch(/^Also protects 1 other artifact\. Rotating/);
		expect(alsoProtectsNote(4)).toMatch(/^Also protects 3 other artifacts\. /);
	});
	it('oneOffCopy', () => {
		expect(oneOffCopy(own)).toMatchObject({ label: 'New password', submit: 'Rotate', toast: 'Password rotated' });
		expect(oneOffCopy(keyed).description).toBe('Replaces team on this artifact only; everyone who unlocked it is signed out.');
		expect(oneOffCopy(priv)).toMatchObject({ label: 'Password', submit: 'Set password', toast: 'Password set' });
	});
});
