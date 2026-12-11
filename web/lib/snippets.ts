import type { Visibility } from './types';

const VISIBILITY_COMMENT: Record<Visibility, string> = {
	private: '# Visibility defaults to private; add ?visibility=public or ?visibility=password&password=… to share it.',
	public: '# ?visibility=public: anyone with the link can open it.',
	password: '# ?visibility=password: anyone with the link and this password can open it. The password is part of the URL below.',
};

/**
 * The name goes into a `#` comment of a shell script; a line break in it would start a new, executable line.
 * Control characters (including CR, LF, tab) and the Unicode line/paragraph separators become a single space.
 */
function oneLine(name: string): string {
	// eslint-disable-next-line no-control-regex
	return name.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, ' ');
}

export function publishSnippet(o: {
	dir: { id: string; name: string; is_home: boolean };
	visibility: Visibility;
	password: string;
}): string {
	const path = o.dir.is_home ? '/api/artifacts' : `/api/dirs/${o.dir.id}/artifacts`;
	const query =
		o.visibility === 'public'
			? '?visibility=public'
			: o.visibility === 'password'
				? `?visibility=password&password=${o.password ? encodeURIComponent(o.password) : '<password>'}`
				: '';
	const target = o.dir.is_home ? 'into your Home dir (the default when no dir is given).' : `into the dir “${oneLine(o.dir.name)}”.`;
	return [
		`# Publish an artifact to openartifact, ${target}`,
		'# An artifact is a folder: index.html at the root plus any assets it references by relative path.',
		'',
		'# 0. Requirements: OPENARTIFACT_URL (server origin) and OPENARTIFACT_TOKEN (bot token, artk_) in the environment.',
		'#    If either is missing, stop and ask for it — see the "For agents" page for setup.',
		': "${OPENARTIFACT_URL:?OPENARTIFACT_URL is not set — ask the user for the server URL}"',
		': "${OPENARTIFACT_TOKEN:?OPENARTIFACT_TOKEN is not set — ask the user for a bot token}"',
		'',
		'# 1. Zip the CONTENTS of your output folder (index.html must be at the zip root)',
		'(cd out && zip -qr ../artifact.zip .)',
		'',
		'# 2. Publish. X-Title is optional. Response: {"id":"<id>","url":"/a/<id>","files":N,"size":bytes}',
		VISIBILITY_COMMENT[o.visibility],
		`curl -sS -X POST "$OPENARTIFACT_URL${path}${query}" \\`,
		'  -H "Authorization: Bearer $OPENARTIFACT_TOKEN" \\',
		'  -H "Content-Type: application/zip" \\',
		'  -H "X-Title: My page title" \\',
		'  --data-binary @artifact.zip',
		'# The shareable link is $OPENARTIFACT_URL/a/<id>',
		'',
		'# Single self-contained HTML instead of a zip: POST it with -H "Content-Type: text/html"; it becomes index.html.',
		'',
		'# 3. Update in place. <id> is the "id" from the publish response. The link never changes;',
		"#    each update bumps the artifact's revision (v1 → v2 → …), shown in the viewer header.",
		'#   whole bundle:  curl -sS -X PUT "$OPENARTIFACT_URL/api/artifacts/<id>" -H "Authorization: Bearer $OPENARTIFACT_TOKEN" -H "Content-Type: application/zip" --data-binary @artifact.zip',
		'#   index.html only (other files kept): curl -sS -X PUT "$OPENARTIFACT_URL/api/artifacts/<id>" -H "Authorization: Bearer $OPENARTIFACT_TOKEN" -H "Content-Type: text/html" --data-binary @index.html',
		'#   one file:      curl -sS -X PUT "$OPENARTIFACT_URL/api/artifacts/<id>/files/img/chart.png" -H "Authorization: Bearer $OPENARTIFACT_TOKEN" --data-binary @chart.png',
		'',
		'# Limits: 15 MB per file, 50 MB per artifact. Relative paths only — no "..", no leading "/".',
	].join('\n');
}

export function profileSnippet(o: { origin: string; isAdmin: boolean }): string {
	const comment = o.isAdmin ? '# bot token, minted on the Users page' : '# bot token, minted in Settings';
	return [`export OPENARTIFACT_URL="${o.origin}"`, `export OPENARTIFACT_TOKEN="artk_..."   ${comment}`].join('\n');
}
