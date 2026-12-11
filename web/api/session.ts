import { useSyncExternalStore } from 'react';
import { api } from './client';
import type { User } from './types';

let current: User | null = null;
let pending: Promise<User | null> | null = null;
let resolved = false;
const listeners = new Set<() => void>();

function emit(): void {
	for (const l of listeners) l();
}

export function getSession(): User | null {
	return current;
}

export function setSession(u: User | null): void {
	current = u;
	resolved = true;
	pending = null;
	emit();
}

export function ensureSession(): Promise<User | null> {
	if (resolved) return Promise.resolve(current);
	pending ??= api
		.me()
		.then(
			(u) => u,
			(e: unknown) => {
				if (e instanceof Error && 'status' in e && e.status === 401) return null;
				throw e;
			},
		)
		.then(
			(u) => {
				if (!resolved) setSession(u);
				return current;
			},
			(e: unknown) => {
				pending = null;
				throw e;
			},
		);
	return pending;
}

function subscribe(l: () => void): () => void {
	listeners.add(l);
	return () => listeners.delete(l);
}

export function useSession(): User | null {
	return useSyncExternalStore(subscribe, getSession, getSession);
}
