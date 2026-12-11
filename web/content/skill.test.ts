import { describe, expect, it } from 'vitest';
import skill from './SKILL.md?raw';

// SHA-256 of the published `openartifact` skill's SKILL.md. Copy the file byte for byte and update this when the skill changes.
const PUBLISHED_SHA256 = '8c21ac01c7e6640da2197736ee21f2d9fec04d4a15e2f2c0825bd41aa3764dce';

async function sha256(text: string): Promise<string> {
	const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
	return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

describe('SKILL.md', () => {
	it('is the openartifact skill', () => {
		expect(skill.startsWith('---\nname: openartifact\n')).toBe(true);
		for (const h of ['## Publish an artifact', '## Update an artifact (same link)', '## Shared keys', '## Rules']) {
			expect(skill).toContain(h);
		}
	});
	it('is byte-identical to the published skill', async () => {
		expect(await sha256(skill)).toBe(PUBLISHED_SHA256);
	});
});
