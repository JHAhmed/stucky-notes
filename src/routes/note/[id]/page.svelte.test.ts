// T-03: the note page's lifecycle, in Chromium, with Tauri faked. The page
// is mounted as it is; the window, events, database and settings are stand-ins
// that record what the page asked for, and let a test fire window events.

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import type { Note } from '#lib/notes.ts';

const fake = vi.hoisted(() => {
	type Handler = (event: { payload: unknown }) => void;
	const windowHandlers: Record<string, Handler[]> = {};
	const eventHandlers: Record<string, Handler[]> = {};
	const on = (store: Record<string, Handler[]>, name: string, handler: Handler) => {
		(store[name] ??= []).push(handler);
		return Promise.resolve(() => {});
	};
	return {
		windowHandlers,
		eventHandlers,
		on,
		note: null as Note | null,
		/** The page's handler for another window's change to a note. */
		noteChanged: null as ((id: string) => void) | null,
		getNote: vi.fn(),
		updateNote: vi.fn(),
		createNote: vi.fn(),
		invoke: vi.fn(),
		setNoteLayer: vi.fn(),
		bringBack: vi.fn(() => Promise.resolve()),
		window: {
			minimized: false,
			focused: false,
			position: { x: 0, y: 0 },
			size: { width: 0, height: 0 },
			scale: 1,
			setPosition: vi.fn(),
			setSize: vi.fn(),
			setFocus: vi.fn<() => void>(),
			setTitle: vi.fn<(title: string) => void>(),
			startDragging: vi.fn<() => void>(),
			destroy: vi.fn<() => void>()
		}
	};
});

vi.mock('@tauri-apps/api/window', () => {
	const w = fake.window;
	class PhysicalPosition {
		constructor(
			public x: number,
			public y: number
		) {}
	}
	class PhysicalSize {
		constructor(
			public width: number,
			public height: number
		) {}
	}
	const monitor = {
		workArea: { position: { x: 0, y: 0 }, size: { width: 1920, height: 1040 } },
		scaleFactor: 1
	};
	const ok = <T>(value?: T) => Promise.resolve(value);
	return {
		PhysicalPosition,
		PhysicalSize,
		availableMonitors: () => ok([monitor]),
		primaryMonitor: () => ok(monitor),
		monitorFromPoint: () => ok(monitor),
		cursorPosition: () => ok({ x: 500, y: 400 }),
		getCurrentWindow: () => ({
			outerPosition: () => ok({ ...w.position }),
			innerSize: () => ok({ ...w.size }),
			scaleFactor: () => ok(w.scale),
			isMinimized: () => ok(w.minimized),
			isFocused: () => ok(w.focused),
			setPosition: (p: PhysicalPosition) => {
				w.setPosition(p.x, p.y);
				w.position = { x: p.x, y: p.y };
				return ok();
			},
			setSize: (s: PhysicalSize) => {
				w.setSize(s.width, s.height);
				w.size = { width: s.width, height: s.height };
				return ok();
			},
			setFocus: () => ok(w.setFocus()),
			setTitle: (title: string) => ok(w.setTitle(title)),
			startDragging: () => ok(w.startDragging()),
			destroy: () => ok(w.destroy()),
			onMoved: (h: never) => fake.on(fake.windowHandlers, 'moved', h),
			onResized: (h: never) => fake.on(fake.windowHandlers, 'resized', h),
			onFocusChanged: (h: never) => fake.on(fake.windowHandlers, 'focus', h),
			onCloseRequested: (h: never) => fake.on(fake.windowHandlers, 'close', h)
		})
	};
});
vi.mock('@tauri-apps/api/event', () => ({
	listen: (name: string, handler: never) => fake.on(fake.eventHandlers, name, handler)
}));
vi.mock('@tauri-apps/api/core', () => ({ invoke: fake.invoke }));
vi.mock('@tauri-apps/plugin-opener', () => ({ openUrl: vi.fn() }));
vi.mock('#lib/db.ts', () => ({ db: {} }));
vi.mock('#lib/notes.ts', async (original) => ({
	...(await original<typeof import('#lib/notes.ts')>()),
	getNote: fake.getNote,
	updateNote: fake.updateNote,
	createNote: fake.createNote,
	trashNote: vi.fn()
}));
vi.mock('#lib/sync.ts', () => ({
	announceChange: vi.fn(() => Promise.resolve()),
	onNoteChanged: vi.fn((handler: (id: string) => void) => {
		fake.noteChanged = handler;
		return Promise.resolve(() => {});
	})
}));
vi.mock('#lib/settings.ts', () => ({
	loadSettings: vi.fn(() => Promise.resolve({ defaultColor: 'yellow', defaultLayer: 'top' }))
}));
vi.mock('#lib/note-window.ts', async (original) => ({
	...(await original<typeof import('#lib/note-window.ts')>()),
	setNoteLayer: fake.setNoteLayer,
	setNoteRaised: vi.fn(() => Promise.resolve()),
	openNoteWindow: vi.fn(() => Promise.resolve()),
	bringBack: fake.bringBack
}));

// Imported after the mocks, which vi.mock hoists above every import anyway.
const { default: NotePage } = await import('./+page.svelte');

function savedNote(changes: Partial<Note> = {}): Note {
	return {
		id: 'n1',
		kind: 'text',
		content: 'Milk',
		color: 'yellow',
		layer: 'top',
		visible: true,
		x: 300,
		y: 200,
		width: 276,
		height: 276,
		scale: 1,
		homeX: 300,
		homeY: 200,
		homeMonitor: null,
		hideCompleted: true,
		title: '',
		wakeAt: null,
		position: 0,
		createdAt: 1,
		updatedAt: 1,
		editedAt: 1,
		deletedAt: null,
		...changes
	};
}

/** Lets setUp's chain of awaits finish. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

/** Opens the page as Rust would, with "?focus" or "?new" when asked. */
async function open(note: Note | null, search = '') {
	fake.getNote.mockResolvedValue(note);
	history.replaceState(null, '', `${location.pathname}${search}`);
	await render(NotePage, { params: { id: 'n1' } } as never);
	await settle();
}

beforeEach(() => {
	vi.clearAllMocks();
	for (const store of [fake.windowHandlers, fake.eventHandlers]) {
		for (const name of Object.keys(store)) delete store[name];
	}
	Object.assign(fake.window, {
		minimized: false,
		focused: false,
		position: { x: 0, y: 0 },
		size: { width: 0, height: 0 },
		scale: 1
	});
	fake.updateNote.mockResolvedValue(undefined);
	fake.setNoteLayer.mockResolvedValue(undefined);
});

describe('note page: opening', () => {
	it('moves to where the note was saved, then shows it in its layer', async () => {
		await open(savedNote());
		expect(fake.window.setPosition).toHaveBeenCalledWith(300, 200);
		expect(fake.window.setSize).toHaveBeenCalledWith(276, 276);
		expect(fake.setNoteLayer).toHaveBeenCalledWith('top', false);
		expect(fake.window.destroy).not.toHaveBeenCalled();
	});

	// R-09: a desktop note whose "Hide until…" came rises above your windows.
	it('brings a woken desktop note back in front, once it’s shown', async () => {
		await open(savedNote({ layer: 'desktop' }), '?wake');
		expect(fake.bringBack).toHaveBeenCalledOnce();
		expect(fake.setNoteLayer).toHaveBeenCalledWith('desktop', false);
		expect(fake.bringBack.mock.invocationCallOrder[0]).toBeGreaterThan(
			fake.setNoteLayer.mock.invocationCallOrder[0]
		);
	});

	it('leaves a woken note on top, and any other note, as it is', async () => {
		await open(savedNote({ layer: 'top' }), '?wake');
		await open(savedNote({ layer: 'desktop' }));
		expect(fake.bringBack).not.toHaveBeenCalled();
	});

	it('comes forward when opened on purpose', async () => {
		await open(savedNote(), '?focus');
		expect(fake.setNoteLayer).toHaveBeenCalledWith('top', true);
		expect(fake.window.setFocus).toHaveBeenCalled();
	});

	it('closes its window for a hidden note or one in the Trash', async () => {
		await open(savedNote({ visible: false }));
		await open(savedNote({ deletedAt: 5 }));
		expect(fake.window.destroy).toHaveBeenCalledTimes(2);
		expect(fake.setNoteLayer).not.toHaveBeenCalled();
	});
});

/** Fires a window event the page listens to, then lets it finish. */
async function fire(store: 'window' | 'event', name: string, payload: unknown = null) {
	const handlers = (store === 'window' ? fake.windowHandlers : fake.eventHandlers)[name] ?? [];
	for (const handler of handlers) handler({ payload });
	await settle();
}

// C-29: a minimised window is 160×28 at (-32000, -32000). Saved, it came back
// as a sliver of a note.
describe('note page: window size', () => {
	it('saves nothing while the window is minimised', async () => {
		await open(savedNote());
		Object.assign(fake.window, {
			minimized: true,
			position: { x: -32000, y: -32000 },
			size: { width: 160, height: 28 }
		});
		await fire('window', 'resized');
		await new Promise((resolve) => setTimeout(resolve, 450));
		expect(fake.updateNote).not.toHaveBeenCalled();
	});

	it('opens a note saved at a minimised size at the new-note size, and saves it', async () => {
		await open(savedNote({ x: 1333, y: 439, width: 160, height: 28 }));
		expect(fake.window.setSize).toHaveBeenCalledWith(276, 276);
		expect(fake.updateNote).toHaveBeenCalledWith(
			{},
			'n1',
			expect.objectContaining({ width: 276, height: 276 })
		);
	});
});

// C-14: a setup that throws used to leave a hidden webview behind.
describe('note page: a setup that fails', () => {
	it('reports the error and closes its window', async () => {
		fake.invoke.mockResolvedValue(undefined);
		fake.getNote.mockRejectedValue(new Error('database is locked'));
		history.replaceState(null, '', location.pathname);
		await render(NotePage, { params: { id: 'n1' } } as never);
		await settle();
		expect(fake.invoke).toHaveBeenCalledWith('report_error', {
			message: expect.stringContaining('database is locked') as unknown
		});
		expect(fake.window.destroy).toHaveBeenCalled();
	});
});

// C-15: Quit and Restart wait for each window to say its save is done.
describe('note page: Quit', () => {
	it('says it saved only once the write has finished', async () => {
		fake.invoke.mockResolvedValue(undefined);
		await open(savedNote());
		let finish = () => {};
		fake.updateNote.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
		// A move waiting to be saved when Quit comes.
		fake.window.position = { x: 320, y: 220 };
		fake.window.size = { width: 276, height: 276 };
		await fire('window', 'moved');
		await fire('event', 'app:before-exit', 7);
		expect(fake.updateNote).toHaveBeenCalled();
		expect(fake.invoke).not.toHaveBeenCalledWith('exit_saved', { id: 7 });
		finish();
		await settle();
		expect(fake.invoke).toHaveBeenCalledWith('exit_saved', { id: 7 });
	});
});

// C-27: a restore writes new places for notes that are already open.
describe('note page: a restore', () => {
	async function restoreTo(changes: Partial<Note>) {
		fake.getNote.mockResolvedValue(savedNote(changes));
		fake.noteChanged?.('all');
		await settle();
	}

	it('moves the window to the restored place and size', async () => {
		await open(savedNote());
		fake.window.setPosition.mockClear();
		await restoreTo({ x: 500, y: 400, width: 300, height: 320, homeX: 500, homeY: 400 });
		expect(fake.window.setPosition).toHaveBeenCalledWith(500, 400);
		expect(fake.window.setSize).toHaveBeenCalledWith(300, 320);
	});

	// A note goes home when it can, so a new home alone is a new place.
	it('moves home when only its home changed', async () => {
		await open(savedNote());
		fake.window.setPosition.mockClear();
		await restoreTo({ homeX: 500, homeY: 400 });
		expect(fake.window.setPosition).toHaveBeenCalledWith(500, 400);
	});

	it('stays put when its place didn’t change', async () => {
		await open(savedNote());
		fake.window.setPosition.mockClear();
		fake.window.setSize.mockClear();
		await restoreTo({ content: 'Restored words' });
		expect(fake.window.setPosition).not.toHaveBeenCalled();
		expect(fake.window.setSize).not.toHaveBeenCalled();
	});

	it('keeps a move of its own that hasn’t been saved yet', async () => {
		await open(savedNote());
		fake.window.position = { x: 320, y: 220 };
		fake.window.size = { width: 276, height: 276 };
		for (const handler of fake.windowHandlers.moved ?? []) handler({ payload: null });
		fake.window.setPosition.mockClear();
		await restoreTo({ x: 500, y: 400, homeX: 500, homeY: 400 });
		expect(fake.window.setPosition).not.toHaveBeenCalled();
	});
});

// D-44: Narrator and window lists call a note by its name, not "Note".
describe('note page: its window title', () => {
	const titled = () => new Promise((resolve) => setTimeout(resolve, 350));

	it('names the window after the note’s title', async () => {
		await open(savedNote({ title: 'Groceries' }));
		await titled();
		expect(fake.window.setTitle).toHaveBeenLastCalledWith('Groceries - Stucky Notes');
	});

	it('names an untitled note’s window after its first line', async () => {
		await open(savedNote({ content: 'Milk\nEggs' }));
		await titled();
		expect(fake.window.setTitle).toHaveBeenLastCalledWith('Milk - Stucky Notes');
	});
});

describe('note page: Duplicate', () => {
	it('copies the title', async () => {
		fake.createNote.mockResolvedValue(savedNote({ id: 'n2', title: 'Groceries' }));
		await open(savedNote({ title: 'Groceries' }));
		await userEvent.click(page.getByRole('button', { name: 'More actions' }));
		await userEvent.click(page.getByRole('button', { name: 'Duplicate' }));
		await settle();
		expect(fake.createNote).toHaveBeenCalledWith(
			{},
			expect.objectContaining({ title: 'Groceries' })
		);
	});
});

// O-01: Tauri's drag region started Windows' move loop on the press, which
// ate the second click, so the header drags only once the pointer moves.
describe('note page: its header', () => {
	const header = () => document.querySelector('header')!;
	const mouse = (target: Element, type: string, init: MouseEventInit = {}) =>
		target.dispatchEvent(
			new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, buttons: 1, ...init })
		);

	it('drags the window once a press moves, not on the press', async () => {
		await open(savedNote());
		mouse(header(), 'mousedown', { screenX: 100, screenY: 10 });
		mouse(window as never, 'mousemove', { screenX: 102, screenY: 10 });
		expect(fake.window.startDragging).not.toHaveBeenCalled();
		mouse(window as never, 'mousemove', { screenX: 110, screenY: 12 });
		expect(fake.window.startDragging).toHaveBeenCalledOnce();
	});

	it('doesn’t drag after the button is let go', async () => {
		await open(savedNote());
		mouse(header(), 'mousedown', { screenX: 100, screenY: 10 });
		mouse(window as never, 'mouseup', { buttons: 0 });
		mouse(window as never, 'mousemove', { screenX: 140, screenY: 10, buttons: 0 });
		expect(fake.window.startDragging).not.toHaveBeenCalled();
	});

	it('opens the title on a double-click, with or without one', async () => {
		await open(savedNote());
		mouse(header(), 'dblclick');
		await expect.element(page.getByRole('textbox', { name: 'Title' })).toHaveFocus();
	});

	it('doesn’t open the title from a double-click on a button', async () => {
		await open(savedNote());
		mouse(page.getByRole('button', { name: 'Hide note' }).element(), 'dblclick');
		await expect.element(page.getByRole('textbox', { name: 'Title' })).not.toBeInTheDocument();
	});
});

// A-08: Ctrl+Z in the title's field undid the note's text. The field undoes
// its own typing, and only that.
describe('note page: Ctrl+Z in the title', () => {
	const row = () => document.querySelector<HTMLElement>('[data-row-id]')!;
	const field = () => page.getByRole('textbox', { name: 'Title' });

	async function typeThenRename() {
		await open(savedNote({ title: 'Shop' }));
		await userEvent.click(row());
		await userEvent.keyboard('{End} and eggs');
		expect(row().textContent).toBe('Milk and eggs');
		await userEvent.dblClick(page.getByText('Shop', { exact: true }));
	}

	it('undoes the title’s typing, not the note’s', async () => {
		await typeThenRename();
		await userEvent.keyboard('Shopp');
		await userEvent.keyboard('{Control>}z{/Control}');
		expect(row().textContent).toBe('Milk and eggs');
		await expect.element(field()).not.toHaveValue('Shopp');
	});

	it('leaves the note alone when the title has nothing to undo', async () => {
		await typeThenRename();
		await userEvent.keyboard('{Control>}z{/Control}{Control>}z{/Control}');
		expect(row().textContent).toBe('Milk and eggs');
		await expect.element(field()).toHaveValue('Shop');
	});
});

/** Waits out the delayed saves of the test before, so they don't count here. */
async function quiet() {
	await new Promise((resolve) => setTimeout(resolve, 450));
	fake.updateNote.mockClear();
}

// A-09: the other window's change is read from the database, which takes a
// moment. What you type meanwhile mustn't be replaced by the older row.
describe('note page: a reload while you type', () => {
	const row = () => document.querySelector<HTMLElement>('[data-row-id]')!;

	async function type(text: string) {
		await userEvent.click(row());
		await userEvent.keyboard(`{End}${text}`);
	}

	it('keeps text typed while the row is being read', async () => {
		await open(savedNote());
		let read: (note: Note) => void = () => {};
		fake.getNote.mockReturnValue(new Promise<Note>((resolve) => (read = resolve)));
		fake.noteChanged?.('all');
		await type(' and eggs');
		read(savedNote({ color: 'mint' }));
		await settle();
		expect(row().textContent).toBe('Milk and eggs');
	});

	it('keeps text whose save is still on its way', async () => {
		await quiet();
		await open(savedNote());
		let saved = () => {};
		fake.updateNote.mockReturnValue(new Promise<void>((resolve) => (saved = resolve)));
		await type(' and eggs');
		await vi.waitFor(() => expect(fake.updateNote).toHaveBeenCalled());
		// The row from before that save.
		fake.getNote.mockResolvedValue(savedNote());
		fake.noteChanged?.('all');
		await settle();
		expect(row().textContent).toBe('Milk and eggs');
		saved();
	});
});

describe('note page: hiding', () => {
	const field = () => page.getByRole('textbox', { name: 'Title' });
	const press = (code: string) =>
		document.activeElement!.dispatchEvent(
			new KeyboardEvent('keydown', { code, ctrlKey: true, bubbles: true, cancelable: true })
		);

	async function retitle() {
		await open(savedNote({ title: 'Shop' }));
		await userEvent.dblClick(page.getByText('Shop', { exact: true }));
		await userEvent.fill(field(), 'Groceries');
	}

	// A-10: the window went before the field lost focus, so nothing saved it.
	it('keeps a title you were still typing, with Ctrl+W', async () => {
		await retitle();
		press('KeyW');
		await vi.waitFor(() => expect(fake.window.destroy).toHaveBeenCalled());
		expect(fake.updateNote).toHaveBeenCalledWith({}, 'n1', { title: 'Groceries' });
	});

	it('waits for that title to be saved, and so does Quit', async () => {
		fake.invoke.mockResolvedValue(undefined);
		await retitle();
		let saved = () => {};
		fake.updateNote.mockReturnValueOnce(new Promise<void>((resolve) => (saved = resolve)));
		await fire('event', 'app:before-exit', 7);
		expect(fake.updateNote).toHaveBeenCalledWith({}, 'n1', { title: 'Groceries' });
		press('KeyW');
		await settle();
		expect(fake.invoke).not.toHaveBeenCalledWith('exit_saved', { id: 7 });
		expect(fake.window.destroy).not.toHaveBeenCalled();
		saved();
		await settle();
		expect(fake.invoke).toHaveBeenCalledWith('exit_saved', { id: 7 });
		expect(fake.window.destroy).toHaveBeenCalled();
	});

	// A-11: a move is saved 400ms after it ends.
	it.each(['Hide note', 'Move to Trash'])('%s keeps a move made just before', async (name) => {
		fake.window.focused = true;
		await open(savedNote());
		if (name !== 'Hide note') {
			await userEvent.click(page.getByRole('button', { name: 'More actions' }));
		}
		const button = page.getByRole('button', { name }).element() as HTMLElement;
		fake.window.position = { x: 500, y: 400 };
		for (const handler of fake.windowHandlers.moved ?? []) handler({ payload: null });
		button.click();
		await vi.waitFor(() => expect(fake.window.destroy).toHaveBeenCalled());
		expect(fake.updateNote).toHaveBeenCalledWith(
			{},
			'n1',
			expect.objectContaining({ x: 500, y: 400, homeX: 500, homeY: 400 })
		);
	});
});

// A-12: a reload that moved nothing still marked the next move as the app's.
describe('note page: your move after a reload', () => {
	it('becomes its home, though the reload found it in place already', async () => {
		await quiet();
		fake.window.focused = true;
		await open(savedNote());
		// Another place in the row, but the same home, where the window is.
		fake.getNote.mockResolvedValue(savedNote({ x: 310 }));
		fake.noteChanged?.('all');
		await settle();
		fake.window.position = { x: 500, y: 400 };
		await fire('window', 'moved');
		await vi.waitFor(() => expect(fake.updateNote).toHaveBeenCalled());
		expect(fake.updateNote).toHaveBeenCalledWith(
			{},
			'n1',
			expect.objectContaining({ homeX: 500, homeY: 400 })
		);
	});
});
