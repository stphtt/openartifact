import { describe, expect, it } from 'vitest';
import skill from './SKILL.md?raw';

describe('SKILL.md', () => {
	it('is the openartifact skill', () => {
		expect(skill.startsWith('---\nname: openartifact\n')).toBe(true);
		for (const h of ['## Publish an artifact', '## Update an artifact (same link)', '## Shared keys', '## Rules']) {
			expect(skill).toContain(h);
		}
	});
});
