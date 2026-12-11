export type ThemeMode = 'system' | 'light' | 'dark';
export const THEME_KEY = 'openartifact.theme';
export const TREE_KEY = 'openartifact.tree-toggled';

export function readThemeMode(): ThemeMode {
	try {
		const v = localStorage.getItem(THEME_KEY);
		return v === 'light' || v === 'dark' || v === 'system' ? v : 'system';
	} catch {
		return 'system';
	}
}

export function writeThemeMode(m: ThemeMode): void {
	try {
		localStorage.setItem(THEME_KEY, m);
	} catch {
		// storage unavailable; the preference just won't persist
	}
}

export function readTreeToggles(): Set<string> {
	try {
		const parsed: unknown = JSON.parse(localStorage.getItem(TREE_KEY) ?? '[]');
		return Array.isArray(parsed) ? new Set(parsed.filter((x): x is string => typeof x === 'string')) : new Set();
	} catch {
		return new Set();
	}
}

export function writeTreeToggles(s: Set<string>): void {
	try {
		localStorage.setItem(TREE_KEY, JSON.stringify([...s]));
	} catch {
		// storage unavailable; toggles just won't persist
	}
}

/** Home is expanded by default; other dirs are collapsed by default. A toggle flips the default. */
export function isExpanded(dir: { id: string; is_home: boolean }, toggled: Set<string>): boolean {
	return dir.is_home ? !toggled.has(dir.id) : toggled.has(dir.id);
}
