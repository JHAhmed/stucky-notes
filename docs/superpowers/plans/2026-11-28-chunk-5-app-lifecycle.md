# Chunk 5: App Lifecycle Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stucky Notes behaves like a background app. It lives in the tray, keeps running with no windows open, opens a new note at the cursor with Ctrl+Alt+N, reopens your notes on launch, and keeps every note reachable when monitors come and go.

**Architecture:**

- **Placement is pure TypeScript.** `src/lib/placement.ts` decides where a note goes: its home if you can grab it there, otherwise where it is now, otherwise rescued onto the nearest screen. It also places a new note at the cursor. All of it is tested with Vitest on plain rectangles.
- **Rust owns the app shell.** That means the tray and its menu, the global shortcut, the single-instance guard, keeping the process alive with no windows (`prevent_exit`), the main window (built on demand, destroyed on close), and a watcher that notices monitor changes.
- **Rust still never touches the database** (chunk 3). When Rust needs the notes list, it runs a **chore**: a hidden window at `chore/{name}` that does the database work in JS, opens note windows, then destroys itself. Launch uses the `restore` chore and the tray's "Show all notes" uses `show-all`. When the work is done, no window is left behind, so only visible notes own a webview (the RAM-budget ticket).
- **A brand-new note makes itself.** Rust picks an id and opens `note/{id}?new`. The page sees `new`, saves the note at the cursor, and focuses the editor.
- **Events reach note windows the same way as in chunk 4.** "Hide all notes" emits `notes:hide-all`, and every note hides itself, saving as it goes. A monitor change emits `monitors:changed`, and every note checks it's still reachable.

**Tech Stack:** Tauri 2.12.7 with the `tray-icon` feature, `tauri-plugin-global-shortcut` 2.4, `tauri-plugin-single-instance` 2.5, the `uuid` crate, the JS window API (`cursorPosition`, `availableMonitors`, `monitorFromPoint`), Svelte 5, Vitest.

**Spec:**

- Decisions in [docs/wayfinder/map.md](../../wayfinder/map.md):
  - [Where a new note appears, and the default hotkey](../../wayfinder/tickets/new-note-placement.md): next to the cursor, on the cursor's monitor, focused; Ctrl+Alt+N.
  - [Behaviour details](../../wayfinder/tickets/behaviour-details.md): monitor rescue and return home; the tray's left-click and menu.
  - [Closing, hiding, collapsing and deleting a note](../../wayfinder/tickets/note-lifecycle.md): the app keeps running with zero windows; only Quit exits.
  - [Monitors and DPI research](../../research/monitors-dpi.md): physical rects, the work area, a grabbable strip, home vs current, no display-change event in tao.
  - [Budget for RAM](../../wayfinder/tickets/ram-budget.md): only visible notes own a window.
- Decided on 2026-11-28 while planning:
  - Launch shows **notes only**; the main window opens from the tray.
  - The tray menu **leaves Settings out** until chunk 8 builds it.
  - A **second launch is stopped**, and the running copy opens its main window.
  - If Ctrl+Alt+N is **taken by another app**, log it and carry on. The tray's New note still works, and chunk 8's Settings shows the problem.
- Calls made in planning (no ticket needed):
  - Monitor changes are spotted by comparing the monitor list every 2 seconds, since tao has no display-change event.
  - A move made while the note has focus is you dragging it, so that spot becomes its home. Moves made by the app or by Windows don't count.
  - A new note's window lands so the cursor sits on its header, 24px in from the paper's left edge.

## Global Constraints

- Rust doesn't read or write the database. Database work happens in JS through `src/lib/notes.ts`, one SQL statement per write.
- Store geometry in **physical** pixels, plus the scale factor. Check reachability against each monitor's **work area**.
- A note is reachable when at least **48px wide and half the header's height** of its header strip lies inside one work area (both scaled by that monitor's scale factor).
- A note window is the paper plus an **8px** transparent margin; the header is **22px**; the default paper is **260×260** (window 276×276 logical).
- Windows built from the tray, shortcut or single-instance handlers are built in `tauri::async_runtime::spawn`, never inline. These handlers run on the main thread, and building a window waits on that same thread. This is the same reason `open_note` is async.
- Each plugin's crate and npm package (if it has one) match on major and minor. Tauri stays at `~2.12.7`.
- Rust uses 2-space indents (`src-tauri/rustfmt.toml`); run Cargo in PowerShell after refreshing PATH (see the chunk 3 plan).
- Imports from `src/lib` in routes use `#lib/<file>.ts`. Svelte components get `svelte-autofixer` before commit. `bun run lint >/dev/null 2>&1 && echo LINT OK`.
- Every commit message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Out of this chunk

- Settings, changing the hotkey, start on boot, default layer for new notes: chunk 8.
- The Dashboard itself: chunk 7. Until then the main window shows the start page with its dev links.
- Telling a user that the hotkey is taken: chunk 8 (Settings).

## File Structure

| File                                               | Responsibility                                                                 |
| -------------------------------------------------- | ------------------------------------------------------------------------------ |
| `src/lib/placement.ts` (create)                    | Where a note window goes: reachability, rescue, home, a new note at the cursor |
| `src/lib/placement.test.ts` (create)               | Its tests                                                                      |
| `src/lib/notes.ts` (modify)                        | `createNote` takes an id; `showAllNotes`                                       |
| `src/lib/notes.test.ts` (modify)                   | Tests for both                                                                 |
| `src/lib/note-window.ts` (modify)                  | `toScreen`: a Tauri `Monitor` as a placement `Screen`                          |
| `src/routes/note/[id]/+page.svelte` (modify)       | Placement on open and on monitor change, home tracking, new notes, hide all    |
| `src/routes/chore/[name]/+page.svelte` (create)    | The `restore` and `show-all` chores                                            |
| `src-tauri/capabilities/chores.json` (create)      | Permissions for chore windows                                                  |
| `src-tauri/capabilities/notes.json` (modify)       | `allow-set-focus` for new notes                                                |
| `src-tauri/src/notes.rs` (modify)                  | Shared window builder; `new_note`                                              |
| `src-tauri/src/app_windows.rs` (create)            | `open_main`, `run_chore`                                                       |
| `src-tauri/src/tray.rs` (create)                   | The tray icon and its menu                                                     |
| `src-tauri/src/monitors.rs` (create)               | The monitor watcher                                                            |
| `src-tauri/src/lib.rs` (modify)                    | Plugins, shortcut, setup, `prevent_exit`                                       |
| `src-tauri/Cargo.toml`, `tauri.conf.json` (modify) | `tray-icon`, `uuid`, the plugins; no window at launch                          |

---

### Task 1: Placement

**Files:**

- Create: `src/lib/placement.ts`
- Test: `src/lib/placement.test.ts`

**Interfaces:**

- Produces:
  - `type Rect = { x: number; y: number; width: number; height: number }` (physical pixels)
  - `type Screen = { workArea: Rect; scale: number }`
  - `isReachable(rect: Rect, screens: Screen[]): boolean`
  - `rescue(rect: Rect, screens: Screen[]): Rect`
  - `placeNote(current: Rect, home: { x: number; y: number } | null, screens: Screen[]): Rect`
  - `newNoteRect(cursor: { x: number; y: number }, screen: Screen): Rect`

- [ ] **Step 1: Write the failing tests**

`src/lib/placement.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { isReachable, newNoteRect, placeNote, rescue, type Screen } from './placement';

// A 1920×1080 primary monitor with a 40px taskbar, and a 2560×1440 monitor
// to its left (negative x).
const primary: Screen = { workArea: { x: 0, y: 0, width: 1920, height: 1040 }, scale: 1 };
const left: Screen = { workArea: { x: -2560, y: 0, width: 2560, height: 1400 }, scale: 1 };
const note = (x: number, y: number) => ({ x, y, width: 276, height: 276 });

describe('isReachable', () => {
	it('is true for a note well inside a screen', () => {
		expect(isReachable(note(100, 100), [primary])).toBe(true);
	});

	it('needs 48px of the header on screen', () => {
		expect(isReachable(note(1900, 100), [primary])).toBe(false);
		expect(isReachable(note(1700, 100), [primary])).toBe(true);
	});

	it('is false when the header is behind the taskbar', () => {
		expect(isReachable(note(100, 1030), [primary])).toBe(false);
	});

	it('follows a monitor at negative coordinates', () => {
		expect(isReachable(note(-500, 100), [primary, left])).toBe(true);
		expect(isReachable(note(-500, 100), [primary])).toBe(false);
	});
});

describe('rescue', () => {
	it('pulls a note back inside the screen it mostly overlaps', () => {
		expect(rescue(note(1900, 100), [primary])).toEqual(note(1644, 100));
	});

	it('moves a note from a missing monitor to the nearest screen', () => {
		expect(rescue(note(-500, 100), [primary])).toEqual(note(0, 100));
	});

	it('shrinks a note bigger than the screen', () => {
		expect(rescue({ x: -10, y: 0, width: 3000, height: 500 }, [primary])).toEqual({
			x: 0,
			y: 0,
			width: 1920,
			height: 500
		});
	});
});

describe('placeNote', () => {
	it('goes home when home is reachable', () => {
		expect(placeNote(note(100, 100), { x: -500, y: 100 }, [primary, left])).toEqual(
			note(-500, 100)
		);
	});

	it('stays put when home is gone but where it is now is fine', () => {
		expect(placeNote(note(100, 100), { x: -500, y: 100 }, [primary])).toEqual(note(100, 100));
	});

	it('is rescued when neither home nor where it is now is reachable', () => {
		expect(placeNote(note(-500, 100), { x: -600, y: 100 }, [primary])).toEqual(note(0, 100));
	});

	it('uses where it is now when it has no home', () => {
		expect(placeNote(note(100, 100), null, [primary])).toEqual(note(100, 100));
	});
});

describe('newNoteRect', () => {
	it('puts the cursor on the header, 24px in from the paper’s left edge', () => {
		expect(newNoteRect({ x: 500, y: 500 }, primary)).toEqual(note(468, 481));
	});

	it('scales with the monitor', () => {
		const hiDpi: Screen = { ...primary, scale: 1.5 };
		expect(newNoteRect({ x: 500, y: 500 }, hiDpi)).toEqual({
			x: 452,
			y: 472,
			width: 414,
			height: 414
		});
	});

	it('stays inside the work area near a corner', () => {
		expect(newNoteRect({ x: 1910, y: 1035 }, primary)).toEqual(note(1644, 764));
	});
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `bun run test`
Expected: FAIL, `Failed to resolve import "./placement"`.

- [ ] **Step 3: Write `src/lib/placement.ts`**

```ts
// Where a note window goes, in physical pixels. Pure functions over plain
// rectangles, so they can be tested without Tauri.
// docs/research/monitors-dpi.md explains the rules.

export type Rect = { x: number; y: number; width: number; height: number };
/** A monitor: the part not covered by the taskbar, and its scale factor. */
export type Screen = { workArea: Rect; scale: number };

// Logical pixels, from DESIGN.md and src-tauri/src/notes.rs.
const MARGIN = 8;
const HEADER = 22;
const NEW_WINDOW = 260 + 2 * MARGIN;
// How much of the header must be on a screen for you to grab it.
const GRAB_WIDTH = 48;

function overlap(a: Rect, b: Rect): Rect | null {
	const x = Math.max(a.x, b.x);
	const y = Math.max(a.y, b.y);
	const right = Math.min(a.x + a.width, b.x + b.width);
	const bottom = Math.min(a.y + a.height, b.y + b.height);
	return right > x && bottom > y ? { x, y, width: right - x, height: bottom - y } : null;
}

/** The header: the strip you drag a note by, inside the transparent margin. */
function headerOf(rect: Rect, scale: number): Rect {
	return {
		x: rect.x + MARGIN * scale,
		y: rect.y + MARGIN * scale,
		width: rect.width - 2 * MARGIN * scale,
		height: HEADER * scale
	};
}

/** True when enough of the note's header is on one screen to grab it. */
export function isReachable(rect: Rect, screens: Screen[]): boolean {
	return screens.some((screen) => {
		const visible = overlap(headerOf(rect, screen.scale), screen.workArea);
		return (
			visible !== null &&
			visible.width >= GRAB_WIDTH * screen.scale &&
			visible.height >= (HEADER / 2) * screen.scale
		);
	});
}

function clampInto(rect: Rect, area: Rect): Rect {
	const width = Math.min(rect.width, area.width);
	const height = Math.min(rect.height, area.height);
	const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);
	return {
		x: clamp(rect.x, area.x, area.x + area.width - width),
		y: clamp(rect.y, area.y, area.y + area.height - height),
		width,
		height
	};
}

function centreDistance(a: Rect, b: Rect): number {
	const dx = a.x + a.width / 2 - (b.x + b.width / 2);
	const dy = a.y + a.height / 2 - (b.y + b.height / 2);
	return Math.hypot(dx, dy);
}

/** Moves a note fully onto the screen it overlaps most, or the nearest one if it overlaps none. */
export function rescue(rect: Rect, screens: Screen[]): Rect {
	if (screens.length === 0) return rect;
	const area = (screen: Screen) => {
		const shared = overlap(rect, screen.workArea);
		return shared ? shared.width * shared.height : 0;
	};
	const target = screens.reduce((best, screen) => {
		if (area(screen) !== area(best)) return area(screen) > area(best) ? screen : best;
		return centreDistance(rect, screen.workArea) < centreDistance(rect, best.workArea)
			? screen
			: best;
	});
	return clampInto(rect, target.workArea);
}

/** Where a note window should be: home if reachable, else where it is now if reachable, else rescued. */
export function placeNote(
	current: Rect,
	home: { x: number; y: number } | null,
	screens: Screen[]
): Rect {
	if (home) {
		const atHome = { ...current, x: home.x, y: home.y };
		if (isReachable(atHome, screens)) return atHome;
	}
	if (isReachable(current, screens)) return current;
	return rescue(current, screens);
}

/** A new note's window: the cursor lands on its header, 24px in from the paper's left edge. */
export function newNoteRect(cursor: { x: number; y: number }, screen: Screen): Rect {
	const s = screen.scale;
	const size = Math.round(NEW_WINDOW * s);
	const rect = {
		x: Math.round(cursor.x - (MARGIN + 24) * s),
		y: Math.round(cursor.y - (MARGIN + HEADER / 2) * s),
		width: size,
		height: size
	};
	return clampInto(rect, screen.workArea);
}
```

- [ ] **Step 4: Run the tests to see them pass**

Run: `bun run test`
Expected: PASS, all tests.

- [ ] **Step 5: Commit**

```bash
bun run check
bun run lint >/dev/null 2>&1 && echo LINT OK
git add src/lib/placement.ts src/lib/placement.test.ts
git commit -m "Placement: reachability, rescue, home, and a new note at the cursor"
```

---

### Task 2: `createNote` with a given id, and `showAllNotes`

**Files:**

- Modify: `src/lib/notes.ts`
- Modify: `src/lib/notes.test.ts`

**Interfaces:**

- Produces:
  - `createNote(db, init?, now?, id = crypto.randomUUID()): Promise<Note>` (the id is new; existing callers are unchanged)
  - `showAllNotes(db: Db, now = Date.now()): Promise<void>`: every hidden note outside the Trash becomes visible.

- [ ] **Step 1: Add the failing tests**

Add `showAllNotes` to the import from `./notes` in `src/lib/notes.test.ts`, and append:

```ts
describe('createNote with an id', () => {
	it('uses the id it is given', async () => {
		const note = await createNote(db, {}, 1000, 'chosen-id');
		expect(note.id).toBe('chosen-id');
		expect(await getNote(db, 'chosen-id')).not.toBeNull();
	});
});

describe('showAllNotes', () => {
	it('shows hidden notes but leaves the Trash alone', async () => {
		const hidden = await createNote(db, { visible: false });
		const trashed = await createNote(db, { visible: false });
		await trashNote(db, trashed.id);

		await showAllNotes(db, 5000);

		expect((await getNote(db, hidden.id))?.visible).toBe(true);
		expect((await getNote(db, hidden.id))?.updatedAt).toBe(5000);
		expect((await getNote(db, trashed.id))?.visible).toBe(false);
	});
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `bun run test`
Expected: FAIL, `showAllNotes is not a function`, and the id test fails because the note gets a random id.

- [ ] **Step 3: Change `src/lib/notes.ts`**

Change `createNote`'s signature and its first line:

```ts
export async function createNote(
	db: Db,
	init: NoteChanges = {},
	now = Date.now(),
	// Rust picks the id when it opens a new note's window (Ctrl+Alt+N).
	id: string = crypto.randomUUID()
): Promise<Note> {
	const fields = changedFields(init);
```

(delete the old `const id = crypto.randomUUID();` line), and add after `restoreNote`:

```ts
/** "Show all notes" in the tray: every hidden note outside the Trash becomes visible. */
export async function showAllNotes(db: Db, now = Date.now()): Promise<void> {
	await db.execute(
		'UPDATE notes SET visible = 1, updated_at = $1 WHERE visible = 0 AND deleted_at IS NULL',
		[now]
	);
}
```

- [ ] **Step 4: Run the tests, check and commit**

```bash
bun run test
bun run check
bun run lint >/dev/null 2>&1 && echo LINT OK
git add src/lib/notes.ts src/lib/notes.test.ts
git commit -m "Notes: create with a given id; show all hidden notes"
```

Expected: all tests pass.

---

### Task 3: The note window places itself

**Tauri concepts:**

- **The monitor API.** `availableMonitors()` lists every monitor with its `workArea` (the screen minus the taskbar) and `scaleFactor`, in physical pixels. `cursorPosition()` and `monitorFromPoint(x, y)` find the cursor and the monitor under it. `core:default` already allows all three.
- **`setFocus()`** brings a window to the front with keyboard focus. It needs `core:window:allow-set-focus`.

**Files:**

- Modify: `src/lib/note-window.ts`
- Modify: `src/routes/note/[id]/+page.svelte`
- Modify: `src-tauri/capabilities/notes.json`

**Interfaces:**

- Consumes: Task 1's `placeNote`, `newNoteRect`, `Rect`, `Screen`; Task 2's `createNote(…, id)`.
- Produces:
  - `toScreen(monitor: Monitor): Screen` in `note-window.ts`.
  - The note page now:
    - places itself on open (home, then current, then rescue);
    - treats a move while focused as a new home;
    - handles `?new` (save at the cursor, focus the editor);
    - listens for `notes:hide-all` and `monitors:changed`.

- [ ] **Step 1: Add `toScreen` to `src/lib/note-window.ts`**

Add `import type { Monitor } from '@tauri-apps/api/window';` and `import type { Screen } from './placement';`, then:

```ts
/** A Tauri monitor as the plain shape the placement functions use. */
export function toScreen(monitor: Monitor): Screen {
	const { position, size } = monitor.workArea;
	return {
		workArea: { x: position.x, y: position.y, width: size.width, height: size.height },
		scale: monitor.scaleFactor
	};
}
```

- [ ] **Step 2: Update the note page's script**

In `src/routes/note/[id]/+page.svelte`:

Imports: replace the `@tauri-apps/api/window` import, and add to the others:

```ts
import { tick } from 'svelte';
import { listen } from '@tauri-apps/api/event';
import {
	availableMonitors,
	cursorPosition,
	getCurrentWindow,
	monitorFromPoint,
	PhysicalPosition,
	PhysicalSize,
	primaryMonitor
} from '@tauri-apps/api/window';
import { createNote, … } from '#lib/notes.ts'; // add createNote to the existing list
import { debounce, otherLayer, savedPlacement, setNoteLayer, toScreen } from '#lib/note-window.ts';
import { newNoteRect, placeNote, type Rect } from '#lib/placement.ts';
```

State, under `let revision`:

```ts
// Rust opens a brand-new note's window with "?new" (Ctrl+Alt+N, the tray).
const isNew = new URLSearchParams(location.search).has('new');
// Set when the app moves the window, so that move doesn't become its home.
let movedByApp = false;
```

Replace `saveRect` with:

```ts
async function saveRect() {
	if (!note) return;
	const position = await appWindow.outerPosition();
	const size = await appWindow.innerSize();
	const scale = await appWindow.scaleFactor();
	const rect = { x: position.x, y: position.y, width: size.width, height: size.height, scale };
	// A move while the note has focus is you dragging it, so that spot becomes
	// its home. Moves by the app or by Windows (a monitor going away) don't.
	const byYou = focused && !movedByApp;
	movedByApp = false;
	const changes: NoteChanges = byYou ? { ...rect, homeX: rect.x, homeY: rect.y } : rect;
	Object.assign(note, changes);
	await updateNote(db, params.id, changes);
}
```

Add the placement helpers:

```ts
// Home if it's reachable, else where it was, else rescued onto a screen.
async function targetRect(): Promise<Rect | null> {
	if (!note) return null;
	const current = savedPlacement(note);
	if (!current) return null;
	const home = note.homeX !== null && note.homeY !== null ? { x: note.homeX, y: note.homeY } : null;
	const screens = (await availableMonitors()).map(toScreen);
	return placeNote(current, home, screens);
}

async function moveTo(rect: Rect) {
	await appWindow.setPosition(new PhysicalPosition(rect.x, rect.y));
	await appWindow.setSize(new PhysicalSize(rect.width, rect.height));
}

// A monitor came or went (Rust's watcher): go home, or get rescued.
async function replace() {
	const rect = await targetRect();
	if (!rect) return;
	const position = await appWindow.outerPosition();
	if (position.x === rect.x && position.y === rect.y) return;
	movedByApp = true;
	await moveTo(rect);
}

// A new note: save it where the cursor is, on the cursor's monitor.
async function createAtCursor(): Promise<Note> {
	const cursor = await cursorPosition();
	const monitor = (await monitorFromPoint(cursor.x, cursor.y)) ?? (await primaryMonitor());
	if (!monitor) return createNote(db, {}, Date.now(), params.id);
	const screen = toScreen(monitor);
	const rect = newNoteRect(cursor, screen);
	return createNote(
		db,
		{ ...rect, scale: screen.scale, homeX: rect.x, homeY: rect.y },
		Date.now(),
		params.id
	);
}
```

Replace `setUp` with:

```ts
// Rust opened this window hidden. Put it in place, then show it.
async function setUp() {
	note = await getNote(db, params.id);
	if (!note && isNew) {
		note = await createAtCursor();
		await announceChange(params.id);
	}
	if (!note || !note.visible || note.deletedAt !== null) {
		await appWindow.destroy();
		return;
	}

	const saved = savedPlacement(note);
	const rect = await targetRect();
	if (rect) await moveTo(rect);
	await setNoteLayer(note.layer);
	// Rescued: remember where it is now (its home stays as it was).
	const moved =
		rect &&
		saved &&
		(rect.x !== saved.x ||
			rect.y !== saved.y ||
			rect.width !== saved.width ||
			rect.height !== saved.height);
	if (moved) {
		await saveRect();
	}
	if (isNew) {
		await appWindow.setFocus();
		await tick();
		document.querySelector<HTMLElement>('[data-row-id]')?.focus();
	}

	// These listeners live as long as the window, so they're never removed.
	await appWindow.onMoved(saveGeometry);
	await appWindow.onResized(saveGeometry);
	await appWindow.onFocusChanged(({ payload }) => {
		focused = payload;
		// Never hold unsaved text while another window might edit this note.
		if (!payload) saveContent.flush();
	});
	await onNoteChanged((id) => {
		if (id === params.id && !focused) void reload();
	});
	await listen('notes:hide-all', () => void hide());
	await listen('monitors:changed', () => void replace());
}
```

- [ ] **Step 3: Allow `setFocus` for note windows**

In `src-tauri/capabilities/notes.json`, add `"core:window:allow-set-focus"` after `"core:window:allow-destroy"`.

- [ ] **Step 4: Autofix, check, test and commit**

```bash
npx -y @sveltejs/mcp svelte-autofixer "./src/routes/note/[id]/+page.svelte"
bun run check
bun run lint >/dev/null 2>&1 && echo LINT OK
bun run test
git add src/lib/note-window.ts "src/routes/note/[id]/+page.svelte" src-tauri/capabilities/notes.json
git commit -m "Note windows place themselves: home, rescue, new notes at the cursor, hide all"
```

Expected: `issues: []`, 0 errors, `LINT OK`, all tests pass. Opening notes from `/dev/storage` still works; the rest needs Tasks 4 to 7.

---

### Task 4: New notes, the main window and chores from Rust

**Tauri concepts:**

- **Building windows from Rust on demand.** The main window moves out of `tauri.conf.json` into a function, so it's only created when you ask for it. Closing it destroys it, as with notes.
- **Spawning.** `tauri::async_runtime::spawn` runs an async block on Tauri's background runtime. The tray, shortcut and single-instance handlers use it to build windows without blocking the main thread.
- **A capability per window kind.** Chore windows get their own capability (`chore-*`) with just the database and `destroy`. App commands such as `open_note` are allowed for any window that matches a capability.

**Files:**

- Modify: `src-tauri/Cargo.toml` (`uuid`)
- Modify: `src-tauri/src/notes.rs`
- Create: `src-tauri/src/app_windows.rs`
- Modify: `src-tauri/src/lib.rs`
- Modify: `src-tauri/tauri.conf.json`
- Create: `src/routes/chore/[name]/+page.svelte`
- Create: `src-tauri/capabilities/chores.json`

**Interfaces:**

- Consumes: Task 2's `showAllNotes`; `listNotes`, `openNoteWindow`, `announceChange`.
- Produces (Rust, used by Tasks 5 and 6):
  - `notes::new_note(app: &AppHandle)`
  - `app_windows::open_main(app: &AppHandle)`
  - `app_windows::run_chore(app: &AppHandle, name: &'static str)` with names `"restore"` and `"show-all"`

- [ ] **Step 1: Add `uuid`**

In `src-tauri/Cargo.toml` under `[dependencies]`: `uuid = { version = "1", features = ["v4"] }`.

- [ ] **Step 2: Share the note window builder and add `new_note`**

In `src-tauri/src/notes.rs`, turn the builder in `open_note` into a function both paths use. Replace `open_note` with:

```rust
/// Opens the note's window, or brings it forward if it's already open.
/// The window starts hidden: the note page moves it to its saved spot and
/// then shows it through set_note_layer.
// Async because building a window from a sync command deadlocks on Windows.
#[tauri::command]
pub async fn open_note(app: AppHandle, id: String) -> Result<(), String> {
  if let Some(window) = app.get_webview_window(&label(&id)) {
    window.show().map_err(|e| e.to_string())?;
    window.set_focus().map_err(|e| e.to_string())?;
    return Ok(());
  }
  build_note_window(&app, &id, format!("note/{id}")).map_err(|e| e.to_string())
}

/// Opens a window for a brand-new note. The page sees "?new", saves the note
/// at the mouse cursor and focuses it. Used by Ctrl+Alt+N and the tray.
pub fn new_note(app: &AppHandle) {
  let id = uuid::Uuid::new_v4().to_string();
  let app = app.clone();
  tauri::async_runtime::spawn(async move {
    if let Err(error) = build_note_window(&app, &id, format!("note/{id}?new")) {
      log::warn!("Couldn't open a new note: {error}");
    }
  });
}

fn build_note_window(app: &AppHandle, id: &str, path: String) -> tauri::Result<()> {
  let window = WebviewWindowBuilder::new(app, label(id), WebviewUrl::App(path.into()))
    // …the same builder calls as before, from .title("Note") to .maximizable(false)…
    .build()?;

  #[cfg(windows)]
  {
    if let Err(error) = crate::win32::hide_from_alt_tab(&window) {
      log::warn!("Couldn't hide a note from Alt+Tab: {error}");
    }

    // Low memory while unfocused, normal while you're using the note.
    let watched = window.clone();
    window.on_window_event(move |event| {
      if let WindowEvent::Focused(focused) = event {
        crate::win32::set_low_memory(&watched, !focused);
      }
    });
  }

  Ok(())
}
```

(The builder chain is copied unchanged from today's `open_note`, including its comments.)

- [ ] **Step 3: Write `src-tauri/src/app_windows.rs`**

```rust
use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindowBuilder};

/// Opens the main window (the Dashboard, from chunk 7), or brings it forward.
/// It isn't created at launch, and closing it destroys it: the app keeps
/// running in the tray.
pub fn open_main(app: &AppHandle) {
  if let Some(window) = app.get_webview_window("main") {
    let _ = window.unminimize();
    let _ = window.show();
    let _ = window.set_focus();
    return;
  }
  let app = app.clone();
  // The tray and shortcut handlers run on the main thread, and building a
  // window waits on that thread, so build it on Tauri's background runtime.
  tauri::async_runtime::spawn(async move {
    let built = WebviewWindowBuilder::new(&app, "main", WebviewUrl::default())
      .title("Stucky Notes")
      .inner_size(800.0, 600.0)
      .center()
      .build();
    if let Err(error) = built {
      log::warn!("Couldn't open the main window: {error}");
    }
  });
}

/// Runs a chore: a hidden window at chore/{name} that does its database work
/// in JS (Rust never touches the database), then destroys itself.
pub fn run_chore(app: &AppHandle, name: &'static str) {
  let label = format!("chore-{name}");
  if app.get_webview_window(&label).is_some() {
    return;
  }
  let app = app.clone();
  tauri::async_runtime::spawn(async move {
    let url = WebviewUrl::App(format!("chore/{name}").into());
    let built = WebviewWindowBuilder::new(&app, label, url)
      .visible(false)
      .skip_taskbar(true)
      .build();
    if let Err(error) = built {
      log::warn!("Couldn't run the {name} chore: {error}");
    }
  });
}
```

- [ ] **Step 4: Write the chore page**

`src/routes/chore/[name]/+page.svelte`:

```svelte
<script lang="ts">
	import { onMount } from 'svelte';
	import { getCurrentWindow } from '@tauri-apps/api/window';
	import { db } from '#lib/db.ts';
	import { listNotes, showAllNotes } from '#lib/notes.ts';
	import { openNoteWindow } from '#lib/note-window.ts';
	import { announceChange } from '#lib/sync.ts';
	import type { PageProps } from './$types';

	// A hidden window Rust opens to do database work, since Rust never touches
	// the database. It does one job, then destroys itself.
	let { params }: PageProps = $props();

	async function run() {
		try {
			if (params.name === 'show-all') {
				await showAllNotes(db);
				// Any id: the storage page and Dashboard refresh on every change.
				await announceChange('all');
			}
			// restore and show-all both end by opening every visible note.
			for (const note of await listNotes(db)) {
				if (note.visible) await openNoteWindow(note.id);
			}
		} finally {
			await getCurrentWindow().destroy();
		}
	}

	onMount(() => {
		void run();
	});
</script>
```

`openNoteWindow` on a note that's already open just brings it forward. Each note window places and shows itself.

- [ ] **Step 5: Chore permissions, and no window at launch**

`src-tauri/capabilities/chores.json`:

```json
{
	"$schema": "../gen/schemas/desktop-schema.json",
	"identifier": "chores",
	"description": "Permissions for hidden chore windows",
	"windows": ["chore-*"],
	"permissions": ["core:default", "sql:default", "sql:allow-execute", "core:window:allow-destroy"]
}
```

In `src-tauri/tauri.conf.json`, set `"windows": []`. The main window is now built by `open_main`, and `default.json` still grants it the same permissions by its label `main`.

- [ ] **Step 6: Restore notes at launch**

In `src-tauri/src/lib.rs`, add `mod app_windows;` and, at the end of `setup` before `Ok(())`:

```rust
      // Reopen every visible note.
      app_windows::run_chore(app.handle(), "restore");
```

- [ ] **Step 7: Compile, check and commit**

In PowerShell, from `src-tauri`: `cargo clippy --all-targets -- -D warnings` and `cargo fmt --check`. Expected: no warnings; formatting clean. (`new_note` and `open_main` are unused until Task 5; if clippy calls them dead code, add the tray in the same commit rather than an `allow`.)

```bash
npx -y @sveltejs/mcp svelte-autofixer "./src/routes/chore/[name]/+page.svelte"
bun run check
bun run lint >/dev/null 2>&1 && echo LINT OK
git add src-tauri src/routes/chore
git commit -m "Rust opens new notes, the main window and chores; launch restores notes"
```

Quick check: `bun tauri dev` now opens no main window, and your visible notes appear. Until Task 5 there's no way to reach `/dev/storage`, so do this check after Task 5.

---

### Task 5: The tray, and running with no windows

**Tauri concepts:**

- **The tray icon** needs Tauri's `tray-icon` feature. `TrayIconBuilder` sets the icon, tooltip and menu. `on_tray_icon_event` hears clicks on the icon, and `on_menu_event` hears menu picks by item id.
- **Menus** are built from `MenuItem::with_id(app, id, text, enabled, accelerator)` and `PredefinedMenuItem::separator`.
- **`prevent_exit`.** When the last window closes, Tauri raises `RunEvent::ExitRequested` with no exit code. Calling `api.prevent_exit()` keeps the app alive. `app.exit(0)` (Quit) raises the same event with code `Some(0)`, which we let through.
- **`emit`** from Rust (`tauri::Emitter`) sends an event to every window, the same as `emit` in JS.

**Files:**

- Modify: `src-tauri/Cargo.toml` (`tray-icon`)
- Create: `src-tauri/src/tray.rs`
- Modify: `src-tauri/src/lib.rs`

**Interfaces:**

- Consumes: Task 4's `new_note`, `open_main`, `run_chore`; Task 3's `notes:hide-all` listener.
- Produces: `tray::create(app: &AppHandle) -> tauri::Result<()>`.

- [ ] **Step 1: Turn on the feature**

`src-tauri/Cargo.toml`: `tauri = { version = "~2.12.7", features = ["tray-icon"] }`.

- [ ] **Step 2: Write `src-tauri/src/tray.rs`**

```rust
use tauri::{
  menu::{Menu, MenuItem, PredefinedMenuItem},
  tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
  AppHandle, Emitter,
};

use crate::{app_windows, notes};

/// The icon in the notification area: left-click opens the main window,
/// right-click shows the menu. Settings joins the menu in chunk 8.
pub fn create(app: &AppHandle) -> tauri::Result<()> {
  let menu = Menu::with_items(
    app,
    &[
      &MenuItem::with_id(app, "new-note", "New note", true, None::<&str>)?,
      &MenuItem::with_id(app, "dashboard", "Dashboard", true, None::<&str>)?,
      &PredefinedMenuItem::separator(app)?,
      &MenuItem::with_id(app, "show-all", "Show all notes", true, None::<&str>)?,
      &MenuItem::with_id(app, "hide-all", "Hide all notes", true, None::<&str>)?,
      &PredefinedMenuItem::separator(app)?,
      &MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?,
    ],
  )?;

  let mut tray = TrayIconBuilder::with_id("main")
    .tooltip("Stucky Notes")
    .menu(&menu)
    .show_menu_on_left_click(false)
    .on_menu_event(|app, event| match event.id.as_ref() {
      "new-note" => notes::new_note(app),
      "dashboard" => app_windows::open_main(app),
      "show-all" => app_windows::run_chore(app, "show-all"),
      // Each note window hides itself, saving as it goes.
      "hide-all" => {
        if let Err(error) = app.emit("notes:hide-all", ()) {
          log::warn!("Couldn't hide the notes: {error}");
        }
      }
      // An exit code, so the prevent_exit check in lib.rs lets it through.
      "quit" => app.exit(0),
      _ => {}
    })
    .on_tray_icon_event(|tray, event| {
      if let TrayIconEvent::Click {
        button: MouseButton::Left,
        button_state: MouseButtonState::Up,
        ..
      } = event
      {
        app_windows::open_main(tray.app_handle());
      }
    });
  if let Some(icon) = app.default_window_icon() {
    tray = tray.icon(icon.clone());
  }
  tray.build(app)?;
  Ok(())
}
```

- [ ] **Step 3: Create the tray and keep the app alive**

In `src-tauri/src/lib.rs`:

- Add `mod tray;` and `use tauri::RunEvent;`.
- In `setup`, before the restore chore: `tray::create(app.handle())?;`
- Replace `.run(tauri::generate_context!()).expect(...)` with:

```rust
    .build(tauri::generate_context!())
    .expect("error while building tauri application")
    .run(|_app, event| {
      // Closing the last window asks to exit with no code. Stay running in the
      // tray; only Quit (app.exit(0), which has a code) ends the app.
      if let RunEvent::ExitRequested { code: None, api, .. } = event {
        api.prevent_exit();
      }
    });
```

- [ ] **Step 4: Compile, run, commit**

Clippy and `cargo fmt --check` as before. Then `bun tauri dev`:

- The tray icon appears, with "Stucky Notes" as its tooltip.
- Left-click opens the main window. Its dev links reach `/dev/storage`.
- Closing every window leaves the app in the tray.
- Quit ends it.

```bash
git add src-tauri
git commit -m "The tray icon and menu; the app keeps running with no windows"
```

---

### Task 6: Ctrl+Alt+N and one running copy

**Tauri concepts:**

- **Global shortcuts** work even when another app has focus. `tauri-plugin-global-shortcut` registers them with Windows. `register` fails if another app owns the key, and we log that and carry on. The handler gets every press and release, so it checks for `ShortcutState::Pressed`.
- **Single instance.** `tauri-plugin-single-instance` stops a second copy at launch and calls our closure in the running copy instead. It must be the **first** plugin registered, because plugins start in the order they're added.

**Files:**

- Modify (via `tauri add`): `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock`, `src-tauri/src/lib.rs`, `package.json`, `bun.lock`, `src-tauri/capabilities/default.json`

**Interfaces:**

- Consumes: Task 4's `new_note`, `open_main`.

- [ ] **Step 1: Add both plugins**

```bash
bun tauri add global-shortcut
bun tauri add single-instance
```

Check (as in chunk 4):

- the crate and npm versions match on major and minor (single-instance has no npm package);
- Cargo resolved both against Tauri 2.12.7. If not, pin the newest plugin version that does.

Pin like the other plugins: `tauri-plugin-global-shortcut = "2.4"`, `tauri-plugin-single-instance = "2.5"`, and the npm package to `~2.4.x`.

If `tauri add` put `global-shortcut:default` in `capabilities/default.json`, remove it: no page uses the JS API until chunk 8's Settings.

- [ ] **Step 2: Wire them up in `src-tauri/src/lib.rs`**

`tauri add` drops its own registration lines; replace them with:

```rust
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};
```

At the top of `run()`:

```rust
  // Ctrl+Alt+N makes a new note, from anywhere. Changeable in Settings (chunk 8).
  let new_note_key = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::ALT), Code::KeyN);
```

As the **first** `.plugin(…)` on the builder:

```rust
    // First, so a second launch stops before anything else starts. The
    // running copy opens its main window instead.
    .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
      app_windows::open_main(app);
    }))
```

After the SQL plugin:

```rust
    .plugin(
      tauri_plugin_global_shortcut::Builder::new()
        .with_handler(move |app, shortcut, event| {
          if shortcut == &new_note_key && event.state() == ShortcutState::Pressed {
            notes::new_note(app);
          }
        })
        .build(),
    )
```

In `setup`, after the log plugin:

```rust
      // If another app owns the key, carry on without it: the tray's New note
      // still works, and Settings (chunk 8) will show the problem.
      if let Err(error) = app.global_shortcut().register(new_note_key) {
        log::warn!("Couldn't register Ctrl+Alt+N: {error}");
      }
```

`setup` becomes `.setup(move |app| { … })` so it can use `new_note_key`. `Shortcut` is `Copy`, so both closures get their own. If the compiler says it isn't, clone it before the first closure.

- [ ] **Step 3: Compile, run, commit**

Clippy and `cargo fmt --check`. Then `bun tauri dev`:

- Ctrl+Alt+N opens a note under the cursor, ready to type.
- With `bun tauri dev` running, start `src-tauri\target\debug\app.exe` (the same debug build; a second `bun tauri dev` would fail first on port 1420). The first copy's main window opens, and no second tray icon appears.

```bash
bun run lint >/dev/null 2>&1 && echo LINT OK
git add src-tauri package.json bun.lock
git commit -m "Ctrl+Alt+N opens a new note at the cursor; one running copy"
```

---

### Task 7: Watching monitors

**Tauri concept:** tao (Tauri's windowing layer) has no event for monitors being plugged in or unplugged. A background thread compares the monitor list every 2 seconds and emits `monitors:changed` when it differs. `available_monitors()` is cheap, and the thread sleeps the rest of the time.

**Files:**

- Create: `src-tauri/src/monitors.rs`
- Modify: `src-tauri/src/lib.rs`

**Interfaces:**

- Consumes: Task 3's `monitors:changed` listener.
- Produces: `monitors::watch(app: AppHandle)`.

- [ ] **Step 1: Write `src-tauri/src/monitors.rs`**

```rust
use std::{thread, time::Duration};
use tauri::{AppHandle, Emitter};

/// Tauri has no event for monitors coming and going, so compare the list every
/// two seconds. When it changes, every note checks it's still reachable (and
/// goes home if its monitor is back).
pub fn watch(app: AppHandle) {
  thread::spawn(move || {
    let mut last = layout(&app);
    loop {
      thread::sleep(Duration::from_secs(2));
      let now = layout(&app);
      if now != last {
        last = now;
        if let Err(error) = app.emit("monitors:changed", ()) {
          log::warn!("Couldn't announce a monitor change: {error}");
        }
      }
    }
  });
}

/// Each monitor's work area and scale, as numbers that can be compared.
fn layout(app: &AppHandle) -> Vec<(i32, i32, u32, u32, u64)> {
  app
    .available_monitors()
    .unwrap_or_default()
    .iter()
    .map(|monitor| {
      let area = monitor.work_area();
      (
        area.position.x,
        area.position.y,
        area.size.width,
        area.size.height,
        monitor.scale_factor().to_bits(),
      )
    })
    .collect()
}
```

- [ ] **Step 2: Start it**

In `src-tauri/src/lib.rs`: `mod monitors;` and, in `setup` after the restore chore, `monitors::watch(app.handle().clone());`.

- [ ] **Step 3: Compile and commit**

Clippy and `cargo fmt --check`.

```bash
git add src-tauri/src/monitors.rs src-tauri/src/lib.rs
git commit -m "Watch for monitors coming and going"
```

---

### Task 8: Run the lifecycle checklist

- [ ] **Step 1: Run it in `bun tauri dev`**

For each line, note pass or fail:

1. **Launch:** no main window opens. Your visible notes appear where you left them, and the tray icon shows.
2. **Tray left-click** opens the main window; clicking it again brings the same window forward.
3. **Close everything:** close the main window and hide every note; the app stays in the tray.
4. **Ctrl+Alt+N** opens a new note under the cursor, focused, ready to type.
   - Try it near a screen edge: the note stays fully on screen.
   - Try it on the second monitor.
   - Try it while another app is focused.
5. **Tray → New note** does the same as Ctrl+Alt+N.
6. **Tray → Hide all notes:** every note closes, and the storage page shows them all hidden. Text typed just before is saved.
7. **Tray → Show all notes:** every hidden note comes back (Trash stays in the Trash).
8. **Tray → Quit:** the app ends. Start it again: the same notes come back in the same places.
9. **Second launch:** with `bun tauri dev` running, start `src-tauri\target\debug\app.exe`. The first copy's main window opens, and there's no second tray icon.
10. **Monitor rescue** (needs two monitors):
    - Put a note on the second monitor, then disconnect it (or turn it off in Settings → Display). Within a few seconds the note lands on the remaining screen.
    - Reconnect it, and the note goes back.
11. **New home:** drag a rescued note somewhere else, then reconnect the monitor. The note stays where you dragged it.
12. **Taskbar:** drag a note so its header sits behind the taskbar, quit, and relaunch. The note is pulled up into the work area.

Fix any failure before Task 9. Write the results down.

---

### Task 9: Record the results

**Files:**

- Modify: `docs/superpowers/plans/2026-11-27-phase-1-roadmap.md`
- Modify: `docs/wayfinder/tickets/behaviour-details.md`, `docs/wayfinder/tickets/new-note-placement.md`

- [ ] **Step 1: Mark chunk 5 done**

In the roadmap's Chunks table, start row 5's "Done when" cell with `**Done.**`.

- [ ] **Step 2: Record the planning decisions**

At the end of the Resolution in `behaviour-details.md`:

```markdown
- **Launch and the tray** (decided 2026-11-28, chunk 5): launch shows notes only; the main window opens from the tray. Settings joins the tray menu in chunk 8. A second launch is stopped, and the running copy opens its main window.
- **Monitor changes** (chunk 5): Rust compares the monitor list every 2 seconds, because tao has no display-change event. A move made while the note is focused sets its home; moves by the app or Windows don't.
```

At the end of the Resolution in `new-note-placement.md`:

```markdown
- **Placement detail** (chunk 5): the cursor lands on the new note's header, 24px in from the paper's left edge, and the note is kept inside the cursor monitor's work area.
- **Hotkey taken** (decided 2026-11-28): log it and carry on; the tray's New note still works. Settings (chunk 8) shows the problem.
```

- [ ] **Step 3: Format and commit**

```bash
bunx prettier --write docs
git add docs
git commit -m "Chunk 5 done; record the launch, tray and monitor decisions"
```
