import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import app from '../src/index.js';
import { call, cookieFrom, makeUser, upload } from './helpers.js';

const artifactPath = (id) => `/api/artifacts/${id}`;
const transition = (id, action, as, json) => call(`${artifactPath(id)}/${action}`, { as, method: 'POST', json });

describe('artifact archive', () => {
	it('takes links and existing previews offline and restores content into Home after recursive folder deletion', async () => {
		const { cookie, homeId } = await makeUser();
		const createDir = async (name, parent_id) => (await (await call('/api/dirs', {
			as: cookie, method: 'POST', json: { name, parent_id }
		})).json()).id;
		const parent = await createDir('Reports', homeId);
		const original = await createDir('2026', parent);
		const uploaded = await call(`/api/dirs/${original}/artifacts?visibility=public`, { as: cookie, method: 'POST', body: '<h1>Report</h1>' });
		expect(uploaded.status).toBe(201);
		const { id } = await uploaded.json();
		const before = await (await call(artifactPath(id), { as: cookie })).json();
		const raw = await call(`/raw/${id}/`);
		expect(raw.status).toBe(200);
		expect(raw.headers.get('cache-control')).toBe('public, no-cache');
		const archived = await transition(id, 'archive', cookie);
		expect(archived.status).toBe(200);
		const { archive_id } = await archived.json();
		for (const path of [`/a/${id}`, `/a/${id}/`, `/a/${id}/index.html`, `/raw/${id}/`, before.preview_url, artifactPath(id), `${artifactPath(id)}/files`]) {
			expect((await call(path, { as: cookie, headers: { 'if-none-match': raw.headers.get('etag'), range: 'bytes=0-1' } })).status).toBe(404);
		}
		expect((await call(`/raw/${id}/`)).headers.get('cache-control')).toBe('no-store');
		expect(await (await call('/api/artifacts/recent', { as: cookie })).json()).toEqual([]);
		expect(await (await call(`/api/dirs/${homeId}/stats`, { as: cookie })).json()).toMatchObject({ total_bytes: 0, artifacts: [] });
		expect((await call(`/api/dirs/${parent}?force=1`, { as: cookie, method: 'DELETE' })).status).toBe(204);
		expect(await (await call('/api/artifacts/archived', { as: cookie })).json()).toMatchObject([
			{ id, archive_id, restore_dir_id: homeId, original_dir_missing: true, visibility: 'public' }
		]);
		const restored = await transition(id, 'restore', cookie, { archive_id });
		expect(restored.status).toBe(200);
		expect(await restored.json()).toEqual({ id, dir_id: homeId });
		expect(await (await call(`/raw/${id}/`)).text()).toBe('<h1>Report</h1>');
		expect(await (await call(artifactPath(id), { as: cookie })).json()).toMatchObject({
			revision: before.revision, content_updated_at: before.content_updated_at, visibility: 'public'
		});
	});

	it('rejects foreign owners and stale confirmations across archive cycles', async () => {
		const { cookie, homeId } = await makeUser();
		const { cookie: admin } = await makeUser({ admin: true });
		const id = await upload(cookie);
		expect((await transition(id, 'archive', admin)).status).toBe(404);
		const first = await transition(id, 'archive', cookie);
		expect(first.status).toBe(200);
		const { archive_id } = await first.json();
		expect((await transition(id, 'archive', cookie)).status).toBe(409);
		expect((await transition(id, 'restore', admin, { archive_id })).status).toBe(404);
		expect(await (await call('/api/artifacts/archived', { as: admin })).json()).toEqual([]);
		expect(await (await transition(id, 'restore', cookie, { archive_id })).json()).toEqual({ id, dir_id: homeId });
		const next = await (await transition(id, 'archive', cookie)).json();
		expect(next.archive_id).not.toBe(archive_id);
		expect((await transition(id, 'restore', cookie, { archive_id })).status).toBe(409);
		expect((await call(`${artifactPath(id)}?archive_id=${archive_id}`, { as: cookie, method: 'DELETE' })).status).toBe(409);
		expect((await call(`${artifactPath(id)}?archive_id=${next.archive_id}`, { as: cookie, method: 'DELETE' })).status).toBe(200);
		expect(await (await call('/api/artifacts/archived', { as: cookie })).json()).toEqual([]);
	});

	it('lets owner tokens archive and preserves shared-key protections until the key is deleted', async () => {
		const { cookie } = await makeUser();
		const send = (path, method, json) => call(path, { as: cookie, method, json });
		const { token } = await (await send('/api/me/tokens', 'POST', { name: 'archive test' })).json();
		const key = await (await send('/api/shared-keys', 'POST', { name: 'Readers', password: 'first secret' })).json();
		const id = await upload({ token }, '<h1>Locked</h1>', '?visibility=password&shared_key=Readers');
		const unlockPath = `/api/unlock/${id}`;
		const unlock = (password) => call(unlockPath, { method: 'POST', json: { password } });
		const unlocked = cookieFrom(await unlock('first secret'));
		expect(unlocked).toBeTruthy();
		const { archive_id } = await (await transition(id, 'archive', { token })).json();
		expect((await call(`/raw/${id}/`, { as: unlocked })).status).toBe(404);
		expect((await unlock('first secret')).status).toBe(404);
		expect((await call(`/api/public/artifacts/${id}`)).status).toBe(404);
		const keyPath = `/api/shared-keys/${key.id}`;
		expect(await (await call(`${keyPath}/artifacts`, { as: cookie })).json()).toMatchObject([{ id, archived: true }]);
		expect((await send(keyPath, 'PATCH', { password: 'second secret' })).status).toBe(200);
		expect((await transition(id, 'restore', { token }, { archive_id })).status).toBe(200);
		expect((await call(`/raw/${id}/`, { as: unlocked })).status).toBe(302);
		expect((await unlock('second secret')).status).toBe(204);
		const next = await (await transition(id, 'archive', cookie)).json();
		expect((await send(keyPath, 'DELETE')).status).toBe(204);
		expect((await transition(id, 'restore', cookie, next)).status).toBe(409);
		const [entry] = await (await call('/api/artifacts/archived', { as: cookie })).json();
		expect(entry).toMatchObject({ visibility: 'private', shared_key: null });
		expect((await transition(id, 'restore', cookie, { archive_id: entry.archive_id })).status).toBe(200);
		expect((await call(`/raw/${id}/`)).status).toBe(404);
	});

	it('rejects archiving while a recursive folder delete holds its storage claim', async () => {
		const { cookie, homeId } = await makeUser();
		const folder = await (await call('/api/dirs', {
			as: cookie, method: 'POST', json: { name: 'Delete', parent_id: homeId }
		})).json();
		const { id } = await (await call(`/api/dirs/${folder.id}/artifacts`, {
			as: cookie, method: 'POST', body: '<h1>Delete</h1>'
		})).json();
		const entered = Promise.withResolvers();
		const release = Promise.withResolvers();
		const deletion = app.request(`/api/dirs/${folder.id}?force=1`, { method: 'DELETE', headers: { cookie } }, {
			...env,
			BUCKET: {
				async delete(keys) {
					entered.resolve();
					await release.promise;
					await env.BUCKET.delete(keys);
				}
			}
		});
		try {
			await Promise.race([entered.promise, deletion.then(() => { throw new Error('expected R2 deletion'); })]);
			expect((await transition(id, 'archive', cookie)).status).toBe(409);
		} finally {
			release.resolve();
		}
		expect((await deletion).status).toBe(204);
		expect(await (await call('/api/artifacts/archived', { as: cookie })).json()).toEqual([]);
		expect((await transition(id, 'archive', cookie)).status).toBe(404);
	});

	it('cleans up archived files when an admin deletes their owner', async () => {
		const owner = await makeUser();
		const { cookie: admin } = await makeUser({ admin: true });
		const id = await upload(owner.cookie);
		expect((await transition(id, 'archive', owner.cookie)).status).toBe(200);
		const key = `artifacts/${id}/index.html`;
		expect(await env.BUCKET.head(key)).not.toBeNull();
		expect((await call(`/api/users/${owner.id}`, { as: admin, method: 'DELETE' })).status).toBe(204);
		expect(await env.BUCKET.head(key)).toBeNull();
		expect(await env.DB.prepare('SELECT id FROM artifacts WHERE id = ?').bind(id).first()).toBeNull();
	});
});
