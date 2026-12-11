import { api } from '../api/client';
import type { TokenRow } from '../api/types';

/** Where a token list and its dialogs read from and write to: one user's tokens (admin) or your own. */
export type TokenSource = {
	list(): Promise<TokenRow[]>;
	create(name: string): Promise<{ token: string }>;
	revoke(id: number): Promise<void>;
};

export function userTokenSource(userId: number): TokenSource {
	return {
		list: () => api.userTokens(userId),
		create: (name) => api.createUserToken(userId, name),
		revoke: (id) => api.revokeToken(id),
	};
}

export const myTokenSource: TokenSource = {
	list: () => api.myTokens(),
	create: (name) => api.createMyToken(name),
	revoke: (id) => api.revokeMyToken(id),
};
