export function sqliteToIso(s: string): string {
	return s.replace(' ', 'T') + 'Z';
}

export function formatBytes(n: number): string {
	if (n < 1024) return `${n} B`;
	if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
	return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

export function plural(n: number, one: string, many: string = one + 's'): string {
	return `${n} ${n === 1 ? one : many}`;
}

export function displayTitle(a: { title: string; id: string }): string {
	return a.title || a.id;
}

export function pageTitle(name?: string): string {
	return name ? `${name} · openartifact` : 'openartifact';
}

export function avatarUrl(username: string): string {
	return `https://api.dicebear.com/9.x/thumbs/svg?seed=${encodeURIComponent(username)}`;
}
