// A-06: a chore's error died with its window, so nobody heard of it. Rust
// closes the window now, once the page has said how the job went.

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';

const fake = vi.hoisted(() => ({
	invoke: vi.fn(),
	wakeDueNotes: vi.fn(),
	listNotes: vi.fn(),
	listEverything: vi.fn()
}));
vi.mock('@tauri-apps/api/core', () => ({ invoke: fake.invoke }));
vi.mock('@tauri-apps/api/window', () => ({ availableMonitors: vi.fn() }));
vi.mock('#lib/db.ts', () => ({ db: {} }));
vi.mock('#lib/notes.ts', () => ({
	wakeDueNotes: fake.wakeDueNotes,
	listNotes: fake.listNotes,
	listEverything: fake.listEverything,
	setPlaces: vi.fn(),
	showAllNotes: vi.fn()
}));
vi.mock('#lib/sync.ts', () => ({ announceChange: vi.fn(() => Promise.resolve()) }));

const { default: ChorePage } = await import('./+page.svelte');

async function run(name: string) {
	await render(ChorePage, { params: { name } } as never);
	await vi.waitFor(() =>
		expect(fake.invoke).toHaveBeenCalledWith('finish_chore', expect.anything())
	);
}

beforeEach(() => {
	vi.resetAllMocks();
	fake.invoke.mockResolvedValue(undefined);
	fake.wakeDueNotes.mockResolvedValue([]);
});

describe('a chore', () => {
	it('tells Rust it is done, last of all', async () => {
		await run('wake');
		expect(fake.invoke).toHaveBeenLastCalledWith('finish_chore', { error: null });
	});

	it.each([
		['wake', fake.wakeDueNotes],
		['restore', fake.listNotes],
		['backup', fake.listEverything]
	])('tells Rust why %s failed', async (name, broken) => {
		broken.mockRejectedValue(new Error('database is locked'));
		await run(name);
		expect(fake.invoke).toHaveBeenCalledExactlyOnceWith('finish_chore', {
			error: 'Error: database is locked'
		});
	});
});

describe('the restore chore', () => {
	// A-03: the other notes' windows, opening after a woken one, could sink it.
	it('opens woken notes last, and hands over the times to come', async () => {
		fake.wakeDueNotes.mockResolvedValue(['woken']);
		fake.listNotes.mockResolvedValue([
			{ id: 'woken', visible: true, wakeAt: null },
			{ id: 'shown', visible: true, wakeAt: null },
			{ id: 'waiting', visible: false, wakeAt: 9 }
		]);
		await run('restore');
		expect(fake.invoke.mock.calls).toEqual([
			['open_note', { id: 'shown', focus: false, wake: false }],
			['open_note', { id: 'woken', focus: false, wake: true }],
			['schedule_wake', { at: 9 }],
			['finish_chore', { error: null }]
		]);
	});
});
