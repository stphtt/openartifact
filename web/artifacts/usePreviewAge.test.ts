import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PREVIEW_TTL_MS } from '../lib/constants';
import { usePreviewAge } from './usePreviewAge';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** Minimal renderHook (no testing-library in this repo). */
function renderHook<P, R>(hook: (p: P) => R, { initialProps }: { initialProps?: P } = {}) {
	const result = { current: undefined as R };
	function Probe({ p }: { p: P }) {
		result.current = hook(p);
		return null;
	}
	const root = createRoot(document.createElement('div'));
	const render = (p: P) => act(() => root.render(createElement(Probe, { p })));
	render(initialProps as P);
	return { result, rerender: render };
}

const START = new Date('2026-12-11T10:00:00Z').getTime();

describe('usePreviewAge', () => {
	beforeEach(() => {
		vi.useFakeTimers();
		vi.setSystemTime(START);
	});
	afterEach(() => vi.useRealTimers());

	it('is false just before the TTL and true at it', () => {
		const { result } = renderHook<undefined, boolean>(() => usePreviewAge(START));
		expect(result.current).toBe(false);
		act(() => void vi.advanceTimersByTime(PREVIEW_TTL_MS - 1000));
		expect(result.current).toBe(false);
		act(() => void vi.advanceTimersByTime(1000));
		expect(result.current).toBe(true);
	});

	it('resets when fetchedAt changes', () => {
		const { result, rerender } = renderHook(({ at }) => usePreviewAge(at), { initialProps: { at: START } });
		act(() => void vi.advanceTimersByTime(PREVIEW_TTL_MS));
		expect(result.current).toBe(true);
		rerender({ at: Date.now() });
		expect(result.current).toBe(false);
	});

	it('re-evaluates when the tab becomes visible again', () => {
		const { result } = renderHook<undefined, boolean>(() => usePreviewAge(START));
		// A throttled background tab: the clock jumps without timers firing.
		vi.setSystemTime(START + PREVIEW_TTL_MS + 5000);
		act(() => void document.dispatchEvent(new Event('visibilitychange')));
		expect(result.current).toBe(true);
	});
});
