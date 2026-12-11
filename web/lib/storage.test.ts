import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	CHUNK_RELOAD_KEY,
	CHUNK_RELOAD_WINDOW_MS,
	TREE_KEY,
	THEME_KEY,
	claimChunkReload,
	isExpanded,
	readThemeMode,
	readTreeToggles,
	writeThemeMode,
	writeTreeToggles,
} from './storage';

afterEach(() => {
	vi.restoreAllMocks();
	localStorage.clear();
});

describe('theme', () => {
	it('reads valid values', () => {
		localStorage.setItem(THEME_KEY, 'dark');
		expect(readThemeMode()).toBe('dark');
	});
	it('falls back to system', () => {
		expect(readThemeMode()).toBe('system');
		localStorage.setItem(THEME_KEY, 'purple');
		expect(readThemeMode()).toBe('system');
		vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
			throw new Error('denied');
		});
		expect(readThemeMode()).toBe('system');
	});
	it('writes and tolerates failure', () => {
		writeThemeMode('light');
		expect(localStorage.getItem(THEME_KEY)).toBe('light');
		vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
			throw new Error('denied');
		});
		expect(() => writeThemeMode('dark')).not.toThrow();
	});
});

describe('tree toggles', () => {
	it('reads', () => {
		localStorage.setItem(TREE_KEY, '["a","b"]');
		expect(readTreeToggles()).toEqual(new Set(['a', 'b']));
		localStorage.setItem(TREE_KEY, '{bad');
		expect(readTreeToggles()).toEqual(new Set());
		localStorage.setItem(TREE_KEY, '7');
		expect(readTreeToggles()).toEqual(new Set());
		localStorage.setItem(TREE_KEY, '[1,null,"a"]');
		expect(readTreeToggles()).toEqual(new Set(['a']));
	});
	it('writes and tolerates failure', () => {
		writeTreeToggles(new Set(['x']));
		expect(localStorage.getItem(TREE_KEY)).toBe('["x"]');
		vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
			throw new Error('denied');
		});
		expect(() => writeTreeToggles(new Set(['y']))).not.toThrow();
	});
	it('isExpanded', () => {
		const home = { id: 'h', is_home: true };
		const other = { id: 'o', is_home: false };
		expect(isExpanded(home, new Set())).toBe(true);
		expect(isExpanded(home, new Set(['h']))).toBe(false);
		expect(isExpanded(other, new Set())).toBe(false);
		expect(isExpanded(other, new Set(['o']))).toBe(true);
	});
});

describe('claimChunkReload', () => {
	afterEach(() => sessionStorage.clear());

	it('allows one reload per window', () => {
		expect(claimChunkReload(1_000_000)).toBe(true);
		expect(sessionStorage.getItem(CHUNK_RELOAD_KEY)).toBe('1000000');
		expect(claimChunkReload(1_000_000 + CHUNK_RELOAD_WINDOW_MS - 1)).toBe(false);
		expect(claimChunkReload(1_000_000 + CHUNK_RELOAD_WINDOW_MS)).toBe(true);
	});
	it('ignores a garbage value', () => {
		sessionStorage.setItem(CHUNK_RELOAD_KEY, 'nope');
		expect(claimChunkReload(5)).toBe(true);
	});
	it('never reloads without storage', () => {
		vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
			throw new Error('denied');
		});
		expect(claimChunkReload(5)).toBe(false);
	});
});
