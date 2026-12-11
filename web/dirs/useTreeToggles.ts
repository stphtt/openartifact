import { useCallback, useEffect, useRef, useState } from 'react';
import { expandAncestors } from '../lib/tree';
import { isExpanded as isExpandedBy, readTreeToggles, writeTreeToggles } from '../lib/storage';
import type { Dir } from '../lib/types';

/** Expansion state of the dir tree: persisted toggles from the default, with the current dir's ancestors forced open. */
export function useTreeToggles(dirs: Dir[], currentDirId: string | null): { isExpanded(d: Dir): boolean; toggle(d: Dir): void } {
	const [toggled, setToggled] = useState(readTreeToggles);
	const initial = useRef(toggled);

	// Re-run the forced expansion when the current dir or the tree shape changes (adjusting state during render, not in an effect).
	const shape = `${currentDirId}|${dirs.map((d) => `${d.id}:${d.parent_id}`).join(',')}`;
	const [seen, setSeen] = useState<string | null>(null);
	if (seen !== shape) {
		setSeen(shape);
		const next = expandAncestors(dirs, currentDirId, toggled);
		if (next !== toggled) setToggled(next);
	}

	useEffect(() => {
		if (toggled !== initial.current) writeTreeToggles(toggled);
	}, [toggled]);

	const isExpanded = useCallback((d: Dir) => isExpandedBy(d, toggled), [toggled]);
	const toggle = useCallback((d: Dir) => {
		setToggled((prev) => {
			const next = new Set(prev);
			if (next.has(d.id)) next.delete(d.id);
			else next.add(d.id);
			return next;
		});
	}, []);
	return { isExpanded, toggle };
}
