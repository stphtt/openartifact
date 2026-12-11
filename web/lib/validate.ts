export const MAX_HTML_BYTES = 15 * 1024 * 1024;
export const MAX_BUNDLE_BYTES = 50 * 1024 * 1024;

export function replaceFileError(file: { name: string; size: number }): string | null {
	const name = file.name.toLowerCase();
	if (name.endsWith('.html') || name.endsWith('.htm')) return file.size > MAX_HTML_BYTES ? 'A single HTML file can be at most 15 MB' : null;
	if (name.endsWith('.zip')) return file.size > MAX_BUNDLE_BYTES ? 'A zip bundle can be at most 50 MB' : null;
	return 'Choose an .html, .htm or .zip file';
}

export function passwordChangeError(f: { current: string; next: string; confirm: string }): string | null {
	if (!f.current || !f.next || !f.confirm) return 'All fields are required';
	if (f.next.length < 8) return 'New password must be at least 8 characters';
	if (f.next !== f.confirm) return 'Passwords do not match';
	return null;
}

export function newPasswordError(password: string): string | null {
	return password.length < 8 ? 'Password must be at least 8 characters' : null;
}
