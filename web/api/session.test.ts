import { beforeEach, describe, expect, it, vi } from 'vitest';

const fetchMock = vi.fn();
const user = { id: 1, username: 'a', is_admin: false };

async function load() {
	vi.resetModules();
	return import('./session');
}

beforeEach(() => {
	fetchMock.mockReset();
	vi.stubGlobal('fetch', fetchMock);
});

describe('session', () => {
	it('ensureSession makes one request for two calls', async () => {
		fetchMock.mockImplementation(() => Promise.resolve(new Response(JSON.stringify(user), { status: 200 })));
		const s = await load();
		const [a, b] = await Promise.all([s.ensureSession(), s.ensureSession()]);
		expect(a).toEqual(user);
		expect(b).toEqual(user);
		expect(fetchMock).toHaveBeenCalledTimes(1);
		expect(s.getSession()).toEqual(user);
	});

	it('401 resolves null', async () => {
		fetchMock.mockResolvedValue(new Response('{"error":"unauthorized"}', { status: 401 }));
		const s = await load();
		await expect(s.ensureSession()).resolves.toBeNull();
		expect(s.getSession()).toBeNull();
	});

	it('500 rejects', async () => {
		fetchMock.mockResolvedValue(new Response('boom', { status: 500, statusText: 'Server Error' }));
		const s = await load();
		await expect(s.ensureSession()).rejects.toMatchObject({ status: 500 });
	});

	it('a rejected fetch rejects', async () => {
		fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
		const s = await load();
		await expect(s.ensureSession()).rejects.toThrow('Failed to fetch');
	});

	it('setSession is returned and skips the request', async () => {
		const s = await load();
		s.setSession(user);
		expect(s.getSession()).toEqual(user);
		await expect(s.ensureSession()).resolves.toEqual(user);
		expect(fetchMock).not.toHaveBeenCalled();
	});
});
