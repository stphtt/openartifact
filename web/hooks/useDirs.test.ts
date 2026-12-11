import { describe, expect, it, vi } from 'vitest';

// A plain function, not vi.fn(): vitest's call tracking reports the rejected promises as unhandled.
let next: () => Promise<unknown> = () => Promise.resolve([]);
let userId = 1;
class ApiError extends Error {
	constructor(
		public status: number,
		message: string,
	) {
		super(message);
	}
}
vi.mock('../api/client', () => ({ ApiError, api: { dirs: () => next() }, errorMessage: (e: unknown) => String(e) }));
vi.mock('../api/session', () => ({ getSession: () => ({ id: userId, username: 'a', is_admin: true }) }));
vi.mock('@tanstack/react-router', () => ({ getRouteApi: () => ({ useLoaderData: () => [] }), useRouter: () => ({}) }));

const { keepOnReload, loadDirs } = await import('./useDirs');

const settle = (p: Promise<unknown>) =>
	p.then(
		(value) => ({ value }),
		(error: unknown) => ({ error }),
	);
const down = () => Promise.reject(new Error('down'));

describe('loadDirs', () => {
	it('throws when the first load fails', async () => {
		next = down;
		expect(await settle(loadDirs({ cause: 'enter' }))).toEqual({ error: new Error('down') });
	});

	it('keeps the last good list when a reload fails', async () => {
		const list = [{ id: 'h' }];
		next = () => Promise.resolve(list);
		expect(await settle(loadDirs({ cause: 'enter' }))).toEqual({ value: list });
		next = down;
		expect(await settle(loadDirs({ cause: 'stay' }))).toEqual({ value: list });
	});

	it('lets a 4xx through on reload', async () => {
		next = () => Promise.resolve([]);
		await loadDirs({ cause: 'enter' });
		next = () => Promise.reject(new ApiError(401, 'unauthorized'));
		expect(await settle(loadDirs({ cause: 'stay' }))).toEqual({ error: new ApiError(401, 'unauthorized') });
	});
});

describe('keepOnReload', () => {
	it('keys the last good data by session user and params', async () => {
		userId = 1;
		await keepOnReload('dir', { dirId: 'a' }, 'enter', () => Promise.resolve('user 1, dir a'));
		expect(await keepOnReload('dir', { dirId: 'a' }, 'stay', down)).toBe('user 1, dir a');
		expect(await settle(keepOnReload('dir', { dirId: 'b' }, 'stay', down))).toEqual({ error: new Error('down') });

		await keepOnReload('dir', { dirId: 'a' }, 'enter', () => Promise.resolve('user 1, dir a'));
		userId = 2;
		expect(await settle(keepOnReload('dir', { dirId: 'a' }, 'stay', down))).toEqual({ error: new Error('down') });
	});
});
