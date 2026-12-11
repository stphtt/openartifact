import type { Visibility } from './types';

export const VISIBILITY_ORDER: Visibility[] = ['private', 'public', 'password'];

export const VISIBILITY: Record<Visibility, { label: string; description: string; dot: 'neutral' | 'success' | 'warning' }> = {
	private: { label: 'Private', description: 'Only you can open links.', dot: 'neutral' },
	public: { label: 'Public', description: 'Anyone with a link can open it.', dot: 'success' },
	password: { label: 'Password', description: 'Anyone with the link and the password.', dot: 'warning' },
};

export function visibilityText(a: { visibility: Visibility; shared_key: { name: string } | null }): string {
	return a.shared_key ? `Shared key · ${a.shared_key.name}` : VISIBILITY[a.visibility].label;
}

export function copiedMessage(v: Visibility): string {
	return v === 'private' ? 'Link copied — this artifact is private' : 'Link copied';
}
