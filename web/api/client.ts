import type {
	ArchivedArtifact,
	Artifact,
	ArtifactPatch,
	Dir,
	DirDetail,
	DirStats,
	KeyArtifact,
	RecentArtifact,
	SharedKey,
	SharedKeyRef,
	TokenRow,
	User,
	UserRow,
} from './types';

export class ApiError extends Error {
	status: number;
	details: unknown;
	constructor(status: number, message: string, details: unknown) {
		super(message);
		this.name = 'ApiError';
		this.status = status;
		this.details = details;
	}
}

export function errorMessage(e: unknown): string {
	return e instanceof Error ? e.message : 'Something went wrong';
}

let onUnauthorized: (() => void) | null = null;

export function setUnauthorizedHandler(fn: (() => void) | null): void {
	onUnauthorized = fn;
}

/**
 * `own401` opts a call out of the global unauthorized handler: `true` for every 401, or a test on the error message for only the
 * 401s the caller handles itself (any other 401 still goes to the handler).
 */
type Options = { method?: string; body?: unknown; raw?: BodyInit; query?: string; own401?: boolean | ((message: string) => boolean) };

async function request(path: string, o: Options = {}): Promise<Response> {
	const init: RequestInit = { credentials: 'same-origin' };
	if (o.method) init.method = o.method;
	if (o.raw !== undefined) init.body = o.raw;
	else if (o.body !== undefined) {
		init.headers = { 'content-type': 'application/json' };
		init.body = JSON.stringify(o.body);
	}
	const res = await fetch(o.query ? `${path}?${o.query}` : path, init);
	if (res.ok) return res;
	const body: unknown = await res.json().catch(() => null);
	const message =
		body && typeof body === 'object' && typeof (body as { error?: unknown }).error === 'string'
			? (body as { error: string }).error
			: res.statusText;
	const own = typeof o.own401 === 'function' ? o.own401(message) : o.own401;
	if (res.status === 401 && !own) onUnauthorized?.();
	throw new ApiError(res.status, message, body);
}

async function json<T>(path: string, o?: Options): Promise<T> {
	return (await request(path, o)).json() as Promise<T>;
}

async function empty(path: string, o?: Options): Promise<void> {
	await request(path, o);
}

const post = (body?: unknown, own401?: Options['own401']): Options => ({ method: 'POST', body, own401 });

/** The server's 401 message for a wrong current password (an expired session is a different 401). */
export const WRONG_PASSWORD = 'Wrong password';
const isWrongPassword = (message: string) => message === WRONG_PASSWORD;
const patch = (body: unknown): Options => ({ method: 'PATCH', body });
const del: Options = { method: 'DELETE' };

export const api = {
	me: () => json<User>('/api/me', { own401: true }),
	login: (username: string, password: string) => json<User>('/api/login', post({ username, password }, true)),
	// own401: an expired session on logout is already signed out, so the global unauthorized redirect must not fire.
	logout: () => empty('/api/logout', post(undefined, true)),

	dirs: () => json<Dir[]>('/api/dirs'),
	dir: (id: string) => json<DirDetail>(`/api/dirs/${id}`),
	dirStats: (id: string) => json<DirStats>(`/api/dirs/${id}/stats`),
	createDir: (b: { name: string; parent_id: string }) => json<{ id: string; name: string; parent_id: string }>('/api/dirs', post(b)),
	updateDir: (id: string, b: { name: string } | { parent_id: string }) => empty(`/api/dirs/${id}`, patch(b)),
	deleteDir: (id: string, o?: { force?: boolean }) => empty(`/api/dirs/${id}`, { ...del, query: o?.force ? 'force=1' : undefined }),

	artifact: (id: string) => json<Artifact>(`/api/artifacts/${id}`),
	recentArtifacts: () => json<RecentArtifact[]>('/api/artifacts/recent'),
	archivedArtifacts: () => json<ArchivedArtifact[]>('/api/artifacts/archived'),
	archiveArtifact: (id: string) => empty(`/api/artifacts/${id}/archive`, post()),
	restoreArtifact: (id: string, archiveId: string, restoreDirId: string) =>
		json<{ id: string; dir_id: string }>(`/api/artifacts/${id}/restore`, post({ archive_id: archiveId, restore_dir_id: restoreDirId })),
	updateArtifact: (id: string, b: ArtifactPatch) => empty(`/api/artifacts/${id}`, patch(b)),
	replaceArtifact: (id: string, file: File) => empty(`/api/artifacts/${id}`, { method: 'PUT', raw: file }),
	deleteArtifact: (id: string, archiveId?: string) =>
		empty(`/api/artifacts/${id}`, archiveId === undefined ? del : { ...del, query: new URLSearchParams({ archive_id: archiveId }).toString() }),

	users: () => json<UserRow[]>('/api/users'),
	createUser: (b: { username: string; password: string; is_admin: boolean }) => empty('/api/users', post(b)),
	updateUser: (id: number, b: { password?: string; is_admin?: boolean }) => json<User>(`/api/users/${id}`, patch(b)),
	deleteUser: (id: number) => empty(`/api/users/${id}`, del),
	userTokens: (userId: number) => json<TokenRow[]>(`/api/users/${userId}/tokens`),
	createUserToken: (userId: number, name: string) => json<{ token: string }>(`/api/users/${userId}/tokens`, post({ name })),
	revokeToken: (id: number) => empty(`/api/tokens/${id}`, del),

	myTokens: () => json<TokenRow[]>('/api/me/tokens'),
	createMyToken: (name: string) => json<{ token: string }>('/api/me/tokens', post({ name })),
	revokeMyToken: (id: number) => empty(`/api/me/tokens/${id}`, del),
	// Only a wrong current password is the dialog's to show; an expired session goes through the global 401 redirect.
	changePassword: (b: { current_password: string; new_password: string }) => empty('/api/me/password', post(b, isWrongPassword)),

	publicArtifact: (id: string) => json<{ id: string; title: string }>(`/api/public/artifacts/${id}`),
	unlock: (id: string, password: string) => empty(`/api/unlock/${id}`, post({ password }, true)),

	sharedKeys: () => json<SharedKey[]>('/api/shared-keys'),
	createSharedKey: (b: { name: string; password: string }) => json<SharedKeyRef>('/api/shared-keys', post(b)),
	sharedKeyArtifacts: (id: string) => json<KeyArtifact[]>(`/api/shared-keys/${id}/artifacts`),
	updateSharedKey: (id: string, b: { name: string } | { password: string }) => empty(`/api/shared-keys/${id}`, patch(b)),
	deleteSharedKey: (id: string) => empty(`/api/shared-keys/${id}`, del),
};
