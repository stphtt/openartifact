import { describe, expect, it } from 'vitest';
import { artifactMenuItems, type ListArtifact } from './artifactMenu';

const a: ListArtifact = {
	id: 'x',
	title: 'T',
	visibility: 'private',
	revision: 1,
	content_updated_at: '2026-01-01 00:00:00',
	size: 1,
	files: 1,
	shared_key: null,
	dir_id: 'd',
};
const labels = (omit?: Parameters<typeof artifactMenuItems>[3]) =>
	artifactMenuItems(
		a,
		() => {},
		() => {},
		omit,
	).map((i) => ('label' in i ? i.label : '---'));

describe('artifactMenuItems', () => {
	it('has the full order with dividers', () => {
		expect(labels()).toEqual([
			'Sharing…',
			'Copy link',
			'Open public view',
			'---',
			'Rename',
			'Move to…',
			'Replace content',
			'Nerd stats',
			'---',
			'Archive…',
			'Delete',
		]);
	});
	it('omits by id', () => {
		expect(labels(['copy'])).not.toContain('Copy link');
		expect(labels(['sharing', 'copy'])[0]).toBe('Open public view');
	});
	it('never leaves a leading, trailing or doubled divider', () => {
		expect(labels(['sharing', 'copy', 'open'])[0]).toBe('Rename');
		expect(labels(['rename', 'move', 'replace', 'stats'])).toEqual(['Sharing…', 'Copy link', 'Open public view', '---', 'Archive…', 'Delete']);
		expect(labels(['delete', 'archive']).at(-1)).toBe('Nerd stats');
	});
});
