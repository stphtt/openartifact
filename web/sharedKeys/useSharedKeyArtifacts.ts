import { api } from '../api/client';
import { useAsync } from '../hooks/useAsync';

/** The artifacts attached to a shared key, loaded on mount. */
export function useSharedKeyArtifacts(keyId: string) {
	return useAsync(() => api.sharedKeyArtifacts(keyId), [keyId]);
}
