import { plural } from './format';
import { VISIBILITY } from './visibility';
import type { Visibility } from './types';

type Shareable = { visibility: Visibility; shared_key: { id: string; name: string } | null };

/** The dialog subtitle: the attached shared key, else the visibility label and what it means. */
export function sharingSubtitle(a: Shareable): string {
	if (a.shared_key) return `Shared key · ${a.shared_key.name}`;
	const v = VISIBILITY[a.visibility];
	return `${v.label} · ${v.description}`;
}

/** An artifact protected by its own password rather than a shared key. */
export function hasOwnPassword(a: Shareable): boolean {
	return a.visibility === 'password' && a.shared_key === null;
}

/** "Also protects N other artifacts…", or null when the key protects only this artifact. `keyArtifactCount` includes this one. */
export function alsoProtectsNote(keyArtifactCount: number | undefined): string | null {
	const others = (keyArtifactCount ?? 0) - 1;
	if (others <= 0) return null;
	return `Also protects ${plural(others, 'other artifact')}. Rotating it changes them too — switch to a one-off password to change only this one.`;
}

/** The one-off password field's label, helper text and submit label, by what the artifact is protected with now. */
export function oneOffCopy(a: Shareable): { label: string; description: string; submit: string; toast: string } {
	if (hasOwnPassword(a)) {
		return {
			label: 'New password',
			description: 'Rotating signs out everyone who unlocked it.',
			submit: 'Rotate',
			toast: 'Password rotated',
		};
	}
	return {
		label: 'Password',
		description: a.shared_key
			? `Replaces ${a.shared_key.name} on this artifact only; everyone who unlocked it is signed out.`
			: 'Anyone with the link and this password can open it.',
		submit: 'Set password',
		toast: 'Password set',
	};
}
