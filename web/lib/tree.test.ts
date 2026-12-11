import { describe, expect, it } from 'vitest';
import type { Dir } from './types';
import { ancestorIds, buildTree, canCreateSubDir, descendantIds, dirDepth, dirMoveTarget, expandAncestors, subtreeHeight } from './tree';

const d = (id: string, parent_id: string | null, name = id, is_home = false): Dir => ({
	id,
	name,
	parent_id,
	created_at: '2026-12-11 00:00:00',
	artifact_count: 0,
	content_updated_at: null,
	is_home,
});

describe('tree', () => {
	it('sorts siblings Home first, then name ignoring case, then id', () => {
		const tree = buildTree([d('1', null, 'beta'), d('2', null, 'Alpha'), d('3', null, 'Home', true)]);
		expect(tree.map((n) => n.name)).toEqual(['Home', 'Alpha', 'beta']);
	});

	it('treats a dir with a missing parent as a root', () => {
		const tree = buildTree([d('a', 'missing')]);
		expect(tree.map((n) => n.id)).toEqual(['a']);
	});

	it('terminates on cycles', () => {
		const dirs = [d('a', 'b'), d('b', 'a')];
		expect(() => buildTree(dirs)).not.toThrow();
		expect(Array.isArray(ancestorIds(dirs, 'a'))).toBe(true);
		expect(typeof dirDepth(dirs, 'a')).toBe('number');
		expect(descendantIds(dirs, 'a')).toBeInstanceOf(Set);
		expect(typeof subtreeHeight(dirs, 'a')).toBe('number');
	});

	const chain = [d('h', null, 'Home', true), d('a', 'h'), d('b', 'a'), d('c', 'b'), d('d', 'c')];

	it('computes depth and height on a chain', () => {
		expect(ancestorIds(chain, 'd')).toEqual(['h', 'a', 'b', 'c']);
		expect(dirDepth(chain, 'h')).toBe(1);
		expect(dirDepth(chain, 'd')).toBe(5);
		expect(canCreateSubDir(5)).toBe(false);
		expect(canCreateSubDir(4)).toBe(true);
		expect(subtreeHeight(chain, 'a')).toBe(4);
		expect(subtreeHeight(chain, 'd')).toBe(1);
		expect([...descendantIds(chain, 'a')].sort()).toEqual(['b', 'c', 'd']);
	});

	it('dirMoveTarget', () => {
		const dirs = [...chain, d('x', 'h'), d('y', 'x')];
		expect(dirMoveTarget(dirs, 'a', 'h')).toEqual({ ok: false, reason: 'Already here' });
		expect(dirMoveTarget(dirs, 'a', 'a')).toEqual({ ok: false, reason: "Can't move a dir into itself" });
		expect(dirMoveTarget(dirs, 'a', 'c')).toEqual({ ok: false, reason: "Can't move a dir into itself" });
		// target y depth 3 + height(a)=4 > 5
		expect(dirMoveTarget(dirs, 'a', 'y')).toEqual({ ok: false, reason: 'Max depth is 5' });
		// target x depth 2 + height(y)=1 = 3
		expect(dirMoveTarget(dirs, 'y', 'h')).toEqual({ ok: true });
	});
});

describe('expandAncestors', () => {
	const dirs = [d('h', null, 'Home', true), d('a', 'h'), d('b', 'a'), d('c', 'b')];

	it('leaves the set alone when ancestors are already open (Home default)', () => {
		const t = new Set<string>();
		expect(expandAncestors(dirs, 'a', t)).toBe(t);
		expect(expandAncestors(dirs, null, t)).toBe(t);
	});

	it('opens collapsed ancestors but not the current dir, without mutating the input', () => {
		const t = new Set<string>();
		const next = expandAncestors(dirs, 'c', t);
		expect([...next].sort()).toEqual(['a', 'b']);
		expect(t.size).toBe(0);
	});

	it('reopens a collapsed Home by removing its toggle', () => {
		const next = expandAncestors(dirs, 'a', new Set(['h']));
		expect(next.has('h')).toBe(false);
	});
});
