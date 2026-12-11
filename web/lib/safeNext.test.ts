import { describe, expect, it } from 'vitest';
import { isWorkerPath, safeNext } from './safeNext';

const origin = 'https://app.example';

describe('safeNext', () => {
	it('keeps same-origin paths', () => {
		expect(safeNext('/admin/d/x?y=1#z', origin)).toBe('/admin/d/x?y=1#z');
	});
	it.each(['', null, undefined, 'admin', '//evil.example', '/\\evil.example', 'https://evil.example/a', 'javascript:alert(1)'])(
		'rejects %s',
		(v) => {
			expect(safeNext(v, origin)).toBeNull();
		},
	);
});

describe('isWorkerPath', () => {
	it('matches worker prefixes', () => {
		for (const p of ['/a/abc', '/raw/abc/', '/preview/t/', '/api/me']) expect(isWorkerPath(p)).toBe(true);
		for (const p of ['/admin', '/about']) expect(isWorkerPath(p)).toBe(false);
	});
});
