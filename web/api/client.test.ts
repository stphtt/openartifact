import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, api, errorMessage, setUnauthorizedHandler } from './client';

const fetchMock = vi.fn();

function reply(status: number, body?: unknown, statusText = ''): Response {
	const text = body === undefined ? '' : typeof body === 'string' ? body : JSON.stringify(body);
	return new Response(status === 204 ? null : text, { status, statusText });
}

beforeEach(() => {
	fetchMock.mockReset();
	vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
	setUnauthorizedHandler(null);
	vi.unstubAllGlobals();
});

describe('errors', () => {
	it('parses a JSON error body', async () => {
		fetchMock.mockResolvedValue(reply(400, { error: 'invalid name' }));
		const e = await api.dirs().catch((x: unknown) => x);
		expect(e).toBeInstanceOf(ApiError);
		expect((e as ApiError).status).toBe(400);
		expect((e as ApiError).message).toBe('invalid name');
		expect((e as ApiError).details).toEqual({ error: 'invalid name' });
	});

	it('falls back to statusText for a non-JSON body', async () => {
		fetchMock.mockResolvedValue(reply(502, '<html>bad gateway</html>', 'Bad Gateway'));
		const e = (await api.dirs().catch((x: unknown) => x)) as ApiError;
		expect(e.message).toBe('Bad Gateway');
		expect(e.details).toBeNull();
	});

	it('errorMessage', () => {
		expect(errorMessage(new Error('x'))).toBe('x');
		expect(errorMessage('x')).toBe('Something went wrong');
	});
});

describe('requests', () => {
	it('sends archive transitions and the archived delete confirmation', async () => {
		fetchMock.mockImplementation(() => Promise.resolve(reply(200, {})));
		await api.archivedArtifacts();
		await api.archiveArtifact('a');
		await api.restoreArtifact('a', 'cycle', 'home');
		await api.deleteArtifact('a', 'cycle');
		expect(fetchMock.mock.calls.map(([url, init]) => [url, init.method, init.body])).toEqual([
			['/api/artifacts/archived', undefined, undefined],
			['/api/artifacts/a/archive', 'POST', undefined],
			['/api/artifacts/a/restore', 'POST', '{"archive_id":"cycle","restore_dir_id":"home"}'],
			['/api/artifacts/a?archive_id=cycle', 'DELETE', undefined],
		]);
	});

	it('deleteDir adds force only when asked', async () => {
		fetchMock.mockImplementation(() => Promise.resolve(reply(204)));
		await api.deleteDir('d', { force: true });
		await api.deleteDir('d');
		expect(fetchMock.mock.calls[0][0]).toBe('/api/dirs/d?force=1');
		expect(fetchMock.mock.calls[0][1].method).toBe('DELETE');
		expect(fetchMock.mock.calls[1][0]).toBe('/api/dirs/d');
	});

	it('replaceArtifact sends the File itself with no content-type', async () => {
		fetchMock.mockResolvedValue(reply(200, { ok: true }));
		const file = new File(['<p>hi</p>'], 'index.html', { type: 'text/html' });
		await api.replaceArtifact('a', file);
		const [url, init] = fetchMock.mock.calls[0];
		expect(url).toBe('/api/artifacts/a');
		expect(init.method).toBe('PUT');
		expect(init.body).toBe(file);
		expect(init.headers).toBeUndefined();
	});

	it('createDir sends JSON', async () => {
		fetchMock.mockResolvedValue(reply(201, { id: 'n', name: 'x', parent_id: 'p' }));
		await api.createDir({ name: 'x', parent_id: 'p' });
		const [url, init] = fetchMock.mock.calls[0];
		expect(url).toBe('/api/dirs');
		expect(init.method).toBe('POST');
		expect(init.headers).toEqual({ 'content-type': 'application/json' });
		expect(init.body).toBe('{"name":"x","parent_id":"p"}');
	});

	it('passes same-origin credentials', async () => {
		fetchMock.mockResolvedValue(reply(200, []));
		await api.dirs();
		expect(fetchMock.mock.calls[0][1].credentials).toBe('same-origin');
	});

	it('a 204 resolves without reading the body', async () => {
		const json = vi.fn();
		const text = vi.fn();
		fetchMock.mockResolvedValue({ ok: true, status: 204, json, text });
		await expect(api.logout()).resolves.toBeUndefined();
		expect(json).not.toHaveBeenCalled();
		expect(text).not.toHaveBeenCalled();
	});

	it('uses the new account paths', async () => {
		fetchMock.mockImplementation(() => Promise.resolve(reply(200, {})));
		await api.updateUser(3, { is_admin: true });
		await api.deleteUser(3);
		await api.myTokens();
		await api.createMyToken('t');
		await api.revokeMyToken(9);
		await api.changePassword({ current_password: 'a', new_password: 'b' });
		const calls = fetchMock.mock.calls.map(([u, i]) => `${i.method ?? 'GET'} ${u}`);
		expect(calls).toEqual([
			'PATCH /api/users/3',
			'DELETE /api/users/3',
			'GET /api/me/tokens',
			'POST /api/me/tokens',
			'DELETE /api/me/tokens/9',
			'POST /api/me/password',
		]);
	});
});

describe('unauthorized handler', () => {
	it('fires once on a 401 and still rejects', async () => {
		const handler = vi.fn();
		setUnauthorizedHandler(handler);
		fetchMock.mockResolvedValue(reply(401, { error: 'unauthorized' }));
		await expect(api.dirs()).rejects.toMatchObject({ status: 401 });
		expect(handler).toHaveBeenCalledTimes(1);
	});

	it.each([
		['login', () => api.login('u', 'p')],
		['me', () => api.me()],
		['unlock', () => api.unlock('a', 'p')],
		['changePassword', () => api.changePassword({ current_password: 'a', new_password: 'b' })],
	])('does not fire for %s', async (_name, call) => {
		const handler = vi.fn();
		setUnauthorizedHandler(handler);
		fetchMock.mockResolvedValue(reply(401, { error: 'Wrong password' }));
		await expect(call()).rejects.toMatchObject({ status: 401 });
		expect(handler).not.toHaveBeenCalled();
	});

	it('fires for changePassword when the 401 is an expired session, not a wrong password', async () => {
		const handler = vi.fn();
		setUnauthorizedHandler(handler);
		fetchMock.mockResolvedValue(reply(401, { error: 'unauthorized' }));
		await expect(api.changePassword({ current_password: 'a', new_password: 'b' })).rejects.toMatchObject({
			status: 401,
			message: 'unauthorized',
		});
		expect(handler).toHaveBeenCalledTimes(1);
	});
});
