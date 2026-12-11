import { describe, expect, it, vi } from 'vitest';

// A plain function, not vi.fn(): vitest's call tracking reports the rejected promises as unhandled.
let next: () => Promise<unknown> = () => Promise.resolve([]);
const dirs = () => next();
vi.mock('../api/client', () => ({ api: { dirs: () => dirs() }, errorMessage: (e: unknown) => String(e) }));
vi.mock('../api/session', () => ({ getSession: () => ({ id: 1, username: 'a', is_admin: true }) }));
vi.mock('@tanstack/react-router', () => ({ getRouteApi: () => ({ useLoaderData: () => [] }), useRouter: () => ({}) }));

const { loadDirs } = await import('./useDirs');

const settle = (p: Promise<unknown>) =>
	p.then(
		(value) => ({ value }),
		(error: unknown) => ({ error }),
	);

describe('loadDirs', () => {
	it('throws when the first load fails', async () => {
		next = () => Promise.reject(new Error('down'));
		expect(await settle(loadDirs())).toEqual({ error: new Error('down') });
	});

	it('keeps the last good list when a reload fails', async () => {
		const list = [{ id: 'h' }];
		next = () => Promise.resolve(list);
		expect(await settle(loadDirs())).toEqual({ value: list });
		next = () => Promise.reject(new Error('down'));
		expect(await settle(loadDirs())).toEqual({ value: list });
	});
});
