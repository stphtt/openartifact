import { describe, expect, it } from 'vitest';
import type { UserRow } from '../api/types';
import { userMenuItems } from './userMenu';

const u = (id: number, is_admin: boolean): UserRow => ({
	id,
	username: `u${id}`,
	is_admin,
	created_at: '2026-01-01 00:00:00',
	token_count: 2,
});
const labels = (user: UserRow, me: number, withTokens = false) =>
	userMenuItems(user, me, () => {}, withTokens).map((i) => ('label' in i ? i.label : i.type));

describe('userMenuItems', () => {
	it('gives another user every action', () => {
		expect(labels(u(2, false), 1)).toEqual(['Reset password', 'Make administrator', 'divider', 'Delete user']);
		expect(labels(u(2, true), 1)).toEqual(['Reset password', 'Remove administrator', 'divider', 'Delete user']);
	});
	it('hides reset password, role and delete on your own row', () => {
		expect(labels(u(1, true), 1)).toEqual([]);
	});
	it('puts token items first on mobile', () => {
		expect(labels(u(1, true), 1, true)).toEqual(['Tokens · 2', 'New token']);
		expect(labels(u(2, false), 1, true)).toEqual([
			'Tokens · 2',
			'New token',
			'Reset password',
			'Make administrator',
			'divider',
			'Delete user',
		]);
	});
});
