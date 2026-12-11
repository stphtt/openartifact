import { isExpanded } from './storage';
import type { Dir } from './types';

export type DirNode = Dir & { children: DirNode[] };
export const MAX_DIR_DEPTH = 5;

function compareDirs(a: Dir, b: Dir): number {
	if (a.is_home !== b.is_home) return a.is_home ? -1 : 1;
	const an = a.name.toLowerCase();
	const bn = b.name.toLowerCase();
	if (an !== bn) return an < bn ? -1 : 1;
	return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

function childrenIndex(dirs: Dir[]): Map<string, Dir[]> {
	const index = new Map<string, Dir[]>();
	for (const d of dirs) {
		if (d.parent_id === null) continue;
		const list = index.get(d.parent_id);
		if (list) list.push(d);
		else index.set(d.parent_id, [d]);
	}
	return index;
}

export function buildTree(dirs: Dir[]): DirNode[] {
	const ids = new Set(dirs.map((d) => d.id));
	const index = childrenIndex(dirs);
	const seen = new Set<string>();
	const build = (d: Dir): DirNode => {
		seen.add(d.id);
		const kids = (index.get(d.id) ?? []).filter((c) => !seen.has(c.id)).sort(compareDirs);
		return { ...d, children: kids.map(build) };
	};
	const roots = dirs.filter((d) => d.parent_id === null || !ids.has(d.parent_id)).sort(compareDirs);
	return roots.map(build);
}

/** Ancestors of `id`, root first, excluding `id`. */
export function ancestorIds(dirs: Dir[], id: string): string[] {
	const byId = new Map(dirs.map((d) => [d.id, d]));
	const visited = new Set<string>([id]);
	const out: string[] = [];
	let parent = byId.get(id)?.parent_id ?? null;
	while (parent !== null && byId.has(parent) && !visited.has(parent)) {
		visited.add(parent);
		out.push(parent);
		parent = byId.get(parent)!.parent_id;
	}
	return out.reverse();
}

/** Home (a root) has depth 1. */
export function dirDepth(dirs: Dir[], id: string): number {
	return ancestorIds(dirs, id).length + 1;
}

export function descendantIds(dirs: Dir[], id: string): Set<string> {
	const index = childrenIndex(dirs);
	const out = new Set<string>();
	const stack = [id];
	while (stack.length) {
		for (const c of index.get(stack.pop()!) ?? []) {
			if (c.id === id || out.has(c.id)) continue;
			out.add(c.id);
			stack.push(c.id);
		}
	}
	return out;
}

/** A leaf has height 1. */
export function subtreeHeight(dirs: Dir[], id: string): number {
	const index = childrenIndex(dirs);
	const walk = (cur: string, path: Set<string>): number => {
		let best = 0;
		for (const c of index.get(cur) ?? []) {
			if (path.has(c.id)) continue;
			best = Math.max(best, walk(c.id, new Set(path).add(c.id)));
		}
		return best + 1;
	};
	return walk(id, new Set([id]));
}

export function canCreateSubDir(depth: number): boolean {
	return depth < MAX_DIR_DEPTH;
}

export type MoveTargetState = { ok: true } | { ok: false; reason: 'Already here' | "Can't move a dir into itself" | 'Max depth is 5' };

export function dirMoveTarget(dirs: Dir[], movingId: string, targetId: string): MoveTargetState {
	const moving = dirs.find((d) => d.id === movingId);
	if (moving && moving.parent_id === targetId) return { ok: false, reason: 'Already here' };
	if (targetId === movingId || descendantIds(dirs, movingId).has(targetId)) return { ok: false, reason: "Can't move a dir into itself" };
	if (dirDepth(dirs, targetId) + subtreeHeight(dirs, movingId) > MAX_DIR_DEPTH) return { ok: false, reason: 'Max depth is 5' };
	return { ok: true };
}

/** Toggles after force-expanding every ancestor of `currentId` (not the dir itself). Returns `toggled` itself when nothing changes. */
export function expandAncestors(dirs: Dir[], currentId: string | null, toggled: Set<string>): Set<string> {
	if (currentId === null) return toggled;
	const byId = new Map(dirs.map((d) => [d.id, d]));
	let next = toggled;
	for (const id of ancestorIds(dirs, currentId)) {
		const dir = byId.get(id);
		if (!dir || isExpanded(dir, next)) continue;
		if (next === toggled) next = new Set(toggled);
		// A toggle flips the default, so flipping a collapsed dir makes it expanded.
		if (next.has(id)) next.delete(id);
		else next.add(id);
	}
	return next;
}
