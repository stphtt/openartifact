import { describe, expect, it } from 'vitest';
import { createLastGood } from './lastGood';

const settle = (p: Promise<unknown>) =>
	p.then(
		(value) => ({ value }),
		(error: unknown) => ({ error }),
	);
const ok =
	<T>(v: T) =>
	() =>
		Promise.resolve(v);
const fail = (e: unknown) => () => Promise.reject(e);
const down = new Error('down');
const fatal = new Error('fatal');

describe('createLastGood', () => {
	const make = () => createLastGood((e) => e !== fatal);

	it('throws when the first load fails', async () => {
		const lg = make();
		expect(await settle(lg.load('s', 'k', 'enter', fail(down)))).toEqual({ error: down });
		expect(await settle(lg.load('s', 'k', 'stay', fail(down)))).toEqual({ error: down });
		expect(lg.takeError()).toBeNull();
	});

	it('keeps the last good data when a reload fails, and records the error once', async () => {
		const lg = make();
		const data = { a: 1 };
		expect(await settle(lg.load('s', 'k', 'enter', ok(data)))).toEqual({ value: data });
		expect(await settle(lg.load('s', 'k', 'stay', fail(down)))).toEqual({ value: data });
		expect(lg.takeError()).toBe(down);
		expect(lg.takeError()).toBeNull();
	});

	it('records only the first of several swallowed errors', async () => {
		const lg = make();
		await lg.load('a', 'k', 'enter', ok(1));
		await lg.load('b', 'k', 'enter', ok(2));
		const second = new Error('second');
		expect(await lg.load('a', 'k', 'stay', fail(down))).toBe(1);
		expect(await lg.load('b', 'k', 'stay', fail(second))).toBe(2);
		expect(lg.takeError()).toBe(down);
		expect(lg.takeError()).toBeNull();
	});

	it('does not give another key (user or params) the last good data', async () => {
		const lg = make();
		await lg.load('s', 'user1:dirA', 'enter', ok('A'));
		expect(await settle(lg.load('s', 'user2:dirA', 'stay', fail(down)))).toEqual({ error: down });
		await lg.load('s', 'user1:dirA', 'enter', ok('A'));
		expect(await settle(lg.load('s', 'user1:dirB', 'stay', fail(down)))).toEqual({ error: down });
		expect(lg.takeError()).toBeNull();
	});

	it('throws on entering a route, even with data from an earlier visit', async () => {
		const lg = make();
		await lg.load('s', 'k', 'enter', ok('A'));
		expect(await settle(lg.load('s', 'k', 'enter', fail(down)))).toEqual({ error: down });
		expect(await settle(lg.load('s', 'k', 'preload', fail(down)))).toEqual({ error: down });
	});

	it('throws errors that are not transient, and forgets the data so a retry from the error view throws too', async () => {
		const lg = make();
		await lg.load('s', 'k', 'enter', ok('A'));
		expect(await settle(lg.load('s', 'k', 'stay', fail(fatal)))).toEqual({ error: fatal });
		expect(await settle(lg.load('s', 'k', 'stay', fail(down)))).toEqual({ error: down });
		expect(lg.takeError()).toBeNull();
	});

	it('keeps the newest good data', async () => {
		const lg = make();
		await lg.load('s', 'k', 'enter', ok('old'));
		await lg.load('s', 'k', 'stay', ok('new'));
		expect(await lg.load('s', 'k', 'stay', fail(down))).toBe('new');
	});
});
