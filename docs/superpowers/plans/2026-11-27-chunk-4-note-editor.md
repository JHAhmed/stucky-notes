# Chunk 4: Note Editor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** You can write in a note. Text notes are lines of text; checklist notes are tasks with one level of sub-tasks. The header switches between the two kinds, picks one of six paper colours, and has a ⋯ menu with "Move to Trash". Links are underlined and open with Ctrl+click. Every edit is saved within a fraction of a second and shows up in other windows.

**Architecture:**

- **One row model for both kinds.** A note's content is a list of rows `{ id, text, done, indent }`. A text note is rows without boxes; a checklist is rows with boxes. All the logic (parsing, saving, converting between kinds, ticking, Enter/Tab/Backspace edits) is pure functions in `src/lib/rows.ts`, tested with Vitest.
- **One editor component, `RowEditor`.** Each row is a `contenteditable="plaintext-only"` span, so the browser handles typing, the caret and undo within a line. The editor intercepts only the keys that change the row structure (Enter, Tab, Shift+Tab, Backspace at the start, arrows between rows, paste) and applies the matching pure function. The note window uses it now; the Dashboard pane will reuse it in chunk 7.
- **Links are painted, not wrapped.** The CSS Custom Highlight API underlines URL ranges without changing the DOM, so the caret is never disturbed. Ctrl+click finds the character under the pointer and opens the URL through Tauri's opener plugin.
- **Saving and sync.** The page saves content 300 ms after the last edit, and at once when the window loses focus. After each save it emits `note:changed` with its window label. Other windows listening for that event reload the note if they aren't focused (docs/wayfinder/tickets/dashboard-editing.md).
- **Popovers use the browser's own `popover` attribute** with CSS anchor positioning: light dismiss, Escape and stacking come for free.

**Tech Stack:** Svelte 5, Tailwind v4, Tauri events (`@tauri-apps/api/event`), `tauri-plugin-opener` 2, the CSS Custom Highlight API, the HTML Popover API and CSS anchor positioning (all in WebView2's Chromium), Vitest.

**Spec:**

- Decisions in [docs/wayfinder/map.md](../../wayfinder/map.md): [How note content is written and stored](../../wayfinder/tickets/note-content-format.md) (structured rows, one level of sub-tasks, ticking rules, clickable URLs, the kind toggle and its conversions), [Editing a note from the Dashboard](../../wayfinder/tickets/dashboard-editing.md) (save at once, `note:changed`, the focused window wins), [Closing, hiding, collapsing and deleting a note](../../wayfinder/tickets/note-lifecycle.md) (Trash), [Behaviour details before the build plan](../../wayfinder/tickets/behaviour-details.md) (built-in undo only).
- Decided on 2026-11-27 while planning: **links open with Ctrl+click** (a plain click edits); the header gets a **⋯ menu with "Move to Trash"** in this chunk.
- Storage format: the `content` column in the [chunk 2 plan](2026-11-27-chunk-2-storage.md#schema): checklists as `- [ ] task` / `- [x] done`, sub-tasks indented two spaces.
- Look: [DESIGN.md](../../../DESIGN.md) "Note windows" (header, body, checklist items, links, colour picker) and "Components" (`popover`).

## Global Constraints

- Content format: one line per row. Text rows: the text, with two leading spaces for an indented row. Checklist rows: `- [ ] text` or `- [x] text`, with two leading spaces for a sub-task. Nothing else is stored.
- One level of sub-tasks. The first row is never indented, and a row with sub-tasks can't be indented.
- Ticking a parent ticks its sub-tasks. Unticking a sub-task unticks its parent. Nothing ticks itself automatically. Unticking a parent leaves its sub-tasks as they are.
- Text → Checklist: each non-empty line becomes an unticked task. Checklist → Text: the words stay, the boxes go, sub-tasks keep their indent.
- Links: `http://`, `https://` and `www.` URLs. A plain click edits; **Ctrl+click opens** in the default browser. Note ink, 1px underline, thicker on hover, tooltip "Ctrl+click to open".
- Undo is the webview's own, within a line. Structural edits (new rows, indents, merges) aren't undoable in Phase 1.
- Every write is one SQL statement through `src/lib/notes.ts`. After a write that other windows should see, emit `note:changed`.
- Every Tauri plugin's crate and npm package must match on major and minor. Tauri itself stays at `~2.12.7`.
- Imports from `src/lib` in routes use `#lib/<file>.ts`; files inside `src/lib` import each other relatively. Svelte components get `svelte-autofixer` before commit.
- Rust and Cargo commands run in PowerShell after refreshing PATH (see the chunk 3 plan). `bun run lint >/dev/null 2>&1 && echo LINT OK`, never through `tail`.
- Every commit message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Out of this chunk

- The Dashboard and its editor pane: chunk 7. `RowEditor` is built so the pane can reuse it.
- Undo for structural edits, collapse: docs/ideas.md.
- Note opacity and frosted blur: chunk 8.

## File Structure

| File                                                       | Responsibility                                                                   |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------- |
| `src/lib/rows.ts` (create)                                 | The row model: parse, serialize, convert kinds, tick, progress, structural edits |
| `src/lib/rows.test.ts` (create)                            | Its tests                                                                        |
| `src/lib/links.ts` (create)                                | Find URLs in a line of text                                                      |
| `src/lib/links.test.ts` (create)                           | Its tests                                                                        |
| `src/lib/note-window.ts` (modify)                          | `debounce` gains `flush()` and `cancel()`                                        |
| `src/lib/note-window.test.ts` (modify)                     | Tests for `flush` and `cancel`                                                   |
| `src/lib/sync.ts` (create)                                 | `announceChange`, `onNoteChanged`: the `note:changed` event                      |
| `src/lib/editor/RowEditor.svelte` (create)                 | The editor                                                                       |
| `src/lib/ui/Popover.svelte` (create)                       | A floating panel anchored to a button                                            |
| `src/lib/ui/ColorPicker.svelte` (create)                   | The colour button and its six swatches                                           |
| `src/lib/ui/NoteMenu.svelte` (create)                      | The ⋯ button and its menu                                                        |
| `src/routes/note/[id]/+page.svelte` (modify)               | Header controls, the editor, saving, sync                                        |
| `src/routes/dev/storage/+page.svelte` (modify)             | Refresh on `note:changed`                                                        |
| `src-tauri/…` and `package.json` (modify, via `tauri add`) | The opener plugin                                                                |
| `src-tauri/capabilities/notes.json` (modify)               | `opener:default` for note windows                                                |

---

### Task 1: The row model

**Files:**

- Create: `src/lib/rows.ts`
- Test: `src/lib/rows.test.ts`

**Interfaces:**

- Consumes: `NoteKind` from `src/lib/notes.ts`.
- Produces:
  - `type Indent = 0 | 1`
  - `type Row = { id: number; text: string; done: boolean; indent: Indent }` (`id` is for the editor only, never stored)
  - `newRow(text?: string, indent?: Indent, done?: boolean): Row`
  - `parseRows(content: string, kind: NoteKind): Row[]` (never empty)
  - `serializeRows(rows: Row[], kind: NoteKind): string`
  - `convertContent(content: string, from: NoteKind, to: NoteKind): string`
  - `toggleRow(rows: Row[], i: number): Row[]`
  - `progress(rows: Row[], i: number): { done: number; total: number } | null`

- [ ] **Step 1: Write the failing tests**

`src/lib/rows.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import {
	convertContent,
	newRow,
	parseRows,
	progress,
	serializeRows,
	toggleRow,
	type Row
} from './rows';

// Rows without their ids, for comparing.
const shape = (rows: Row[]) => rows.map(({ text, done, indent }) => ({ text, done, indent }));

describe('parseRows and serializeRows', () => {
	it('reads a checklist with ticks and sub-tasks', () => {
		const content = '- [ ] Groceries\n  - [x] Milk\n  - [ ] Bread\n- [x] Call the landlord';
		expect(shape(parseRows(content, 'checklist'))).toEqual([
			{ text: 'Groceries', done: false, indent: 0 },
			{ text: 'Milk', done: true, indent: 1 },
			{ text: 'Bread', done: false, indent: 1 },
			{ text: 'Call the landlord', done: true, indent: 0 }
		]);
	});

	it('writes a checklist back exactly', () => {
		const content = '- [ ] Groceries\n  - [x] Milk\n- [x] Call the landlord';
		expect(serializeRows(parseRows(content, 'checklist'), 'checklist')).toBe(content);
	});

	it('keeps a text note line for line, indents included', () => {
		const content = 'Ideas\n  one\n\nlast';
		expect(serializeRows(parseRows(content, 'text'), 'text')).toBe(content);
	});

	it('reads a checklist line without a box as an unticked task', () => {
		expect(shape(parseRows('just words', 'checklist'))).toEqual([
			{ text: 'just words', done: false, indent: 0 }
		]);
	});

	it('gives an empty note one empty row', () => {
		expect(shape(parseRows('', 'text'))).toEqual([{ text: '', done: false, indent: 0 }]);
	});

	it('gives every row its own id', () => {
		const [a, b] = parseRows('a\nb', 'text');
		expect(a.id).not.toBe(b.id);
	});
});

describe('convertContent', () => {
	it('turns each non-empty line of text into an unticked task', () => {
		expect(convertContent('Milk\n\n  Bread\n', 'text', 'checklist')).toBe(
			'- [ ] Milk\n  - [ ] Bread'
		);
	});

	it('drops the boxes and keeps sub-task indents going back to text', () => {
		expect(convertContent('- [x] Milk\n  - [ ] Bread', 'checklist', 'text')).toBe('Milk\n  Bread');
	});

	it('never starts a checklist with a sub-task', () => {
		expect(convertContent('  Bread', 'text', 'checklist')).toBe('- [ ] Bread');
	});

	it('turns an empty text note into one empty task', () => {
		expect(convertContent('', 'text', 'checklist')).toBe('- [ ] ');
	});
});

describe('toggleRow and progress', () => {
	const list = () =>
		parseRows('- [ ] Groceries\n  - [ ] Milk\n  - [x] Bread\n- [ ] Call', 'checklist');

	it('ticks a parent and all its sub-tasks', () => {
		expect(toggleRow(list(), 0).map((row) => row.done)).toEqual([true, true, true, false]);
	});

	it('unticks the parent when a sub-task is unticked', () => {
		const ticked = toggleRow(list(), 0);
		expect(toggleRow(ticked, 2).map((row) => row.done)).toEqual([false, true, false, false]);
	});

	it('leaves sub-tasks alone when a parent is unticked', () => {
		const ticked = toggleRow(list(), 0);
		expect(toggleRow(ticked, 0).map((row) => row.done)).toEqual([false, true, true, false]);
	});

	it('does not tick a parent when its last sub-task is ticked', () => {
		expect(toggleRow(list(), 1).map((row) => row.done)).toEqual([false, true, true, false]);
	});

	it('counts a parent’s ticked sub-tasks', () => {
		expect(progress(list(), 0)).toEqual({ done: 1, total: 2 });
	});

	it('has no count for sub-tasks or rows without sub-tasks', () => {
		expect(progress(list(), 1)).toBeNull();
		expect(progress(list(), 3)).toBeNull();
	});

	it('keeps row ids when toggling', () => {
		const rows = [newRow('a')];
		expect(toggleRow(rows, 0)[0].id).toBe(rows[0].id);
	});
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `bun run test`
Expected: FAIL, `Failed to resolve import "./rows"`.

- [ ] **Step 3: Write `src/lib/rows.ts`**

```ts
import type { NoteKind } from './notes';

export type Indent = 0 | 1;

/** One line of a note. `id` only lets the editor track rows; it isn't stored. */
export type Row = { id: number; text: string; done: boolean; indent: Indent };

let nextId = 1;

export function newRow(text = '', indent: Indent = 0, done = false): Row {
	return { id: nextId++, text, done, indent };
}

// "- [ ] task" or "- [x] task", with two leading spaces for a sub-task.
const TASK = /^( {2})?- \[( |x)\] ?(.*)$/;

/** Splits stored content into rows. There is always at least one row. */
export function parseRows(content: string, kind: NoteKind): Row[] {
	return content.split('\n').map((line) => {
		if (kind === 'checklist') {
			const task = TASK.exec(line);
			if (task) return newRow(task[3], task[1] ? 1 : 0, task[2] === 'x');
		}
		return line.startsWith('  ') ? newRow(line.slice(2), 1) : newRow(line);
	});
}

export function serializeRows(rows: Row[], kind: NoteKind): string {
	return rows
		.map((row) => {
			const indent = row.indent ? '  ' : '';
			return kind === 'checklist'
				? `${indent}- [${row.done ? 'x' : ' '}] ${row.text}`
				: indent + row.text;
		})
		.join('\n');
}

/** Rewrites content for the other kind, following the content-format ticket. */
export function convertContent(content: string, from: NoteKind, to: NoteKind): string {
	if (from === to) return content;
	let rows = parseRows(content, from);
	if (to === 'checklist') {
		rows = rows.filter((row) => row.text.trim() !== '').map((row) => ({ ...row, done: false }));
		if (rows.length === 0) rows = [newRow()];
		rows[0] = { ...rows[0], indent: 0 };
	}
	return serializeRows(rows, to);
}

/** Indexes of the sub-tasks directly under row i. */
function childIndexes(rows: Row[], i: number): number[] {
	const children: number[] = [];
	for (let j = i + 1; j < rows.length && rows[j].indent === 1; j++) children.push(j);
	return children;
}

function parentIndex(rows: Row[], i: number): number {
	for (let j = i - 1; j >= 0; j--) if (rows[j].indent === 0) return j;
	return -1;
}

/** Ticks or unticks row i. Ticking a parent ticks its sub-tasks; unticking a sub-task unticks its parent. */
export function toggleRow(rows: Row[], i: number): Row[] {
	const next = rows.map((row) => ({ ...row }));
	const done = !rows[i].done;
	next[i].done = done;
	if (rows[i].indent === 0 && done) {
		for (const j of childIndexes(rows, i)) next[j].done = true;
	}
	if (rows[i].indent === 1 && !done) {
		const parent = parentIndex(rows, i);
		if (parent !== -1) next[parent].done = false;
	}
	return next;
}

/** "n of m sub-tasks ticked" for a parent row, or null for any other row. */
export function progress(rows: Row[], i: number): { done: number; total: number } | null {
	if (rows[i].indent === 1) return null;
	const children = childIndexes(rows, i);
	if (children.length === 0) return null;
	return { done: children.filter((j) => rows[j].done).length, total: children.length };
}
```

- [ ] **Step 4: Run the tests to see them pass**

Run: `bun run test`
Expected: PASS, all tests.

- [ ] **Step 5: Commit**

```bash
bun run check
bun run lint >/dev/null 2>&1 && echo LINT OK
git add src/lib/rows.ts src/lib/rows.test.ts
git commit -m "Row model: parse, save and convert notes; tick and count sub-tasks"
```

---

### Task 2: Structural edits

Every key that changes the row structure becomes a pure function returning the new rows plus where the caret goes.

**Files:**

- Modify: `src/lib/rows.ts`
- Test: `src/lib/rows.test.ts`

**Interfaces:**

- Consumes: Task 1's `Row`, `newRow`.
- Produces:
  - `type Edit = { rows: Row[]; focus: { id: number; offset: number } }`
  - `insertText(rows: Row[], i: number, start: number, end: number, text: string): Edit` (typing a line break or pasting several lines splits rows; Enter is `insertText(…, '\n')`)
  - `indentRow(rows: Row[], i: number, offset: number): Edit | null`
  - `outdentRow(rows: Row[], i: number, offset: number): Edit | null`
  - `removeRow(rows: Row[], i: number): Edit | null`
  - `mergeWithPrevious(rows: Row[], i: number): Edit | null`
  - `null` means "nothing to do".

- [ ] **Step 1: Add the failing tests**

Append to `src/lib/rows.test.ts`, and add the new names to its import from `./rows`:

```ts
import {
	// …the existing names, plus:
	indentRow,
	insertText,
	mergeWithPrevious,
	outdentRow,
	removeRow
} from './rows';
```

```ts
describe('insertText', () => {
	it('splits a row where Enter is pressed', () => {
		const rows = parseRows('  - [x] Milk and bread', 'checklist');
		const edit = insertText(rows, 0, 9, 9, '\n');
		expect(shape(edit.rows)).toEqual([
			{ text: 'Milk and ', done: true, indent: 1 },
			{ text: 'bread', done: false, indent: 1 }
		]);
		expect(edit.focus).toEqual({ id: edit.rows[1].id, offset: 0 });
	});

	it('replaces the selection with pasted text', () => {
		const edit = insertText(parseRows('Hello world', 'text'), 0, 6, 11, 'there');
		expect(shape(edit.rows)).toEqual([{ text: 'Hello there', done: false, indent: 0 }]);
		expect(edit.focus.offset).toBe(11);
	});

	it('keeps the tick with the words when Enter is pressed at the start of a row', () => {
		const edit = insertText(parseRows('- [x] Milk', 'checklist'), 0, 0, 0, '\n');
		expect(shape(edit.rows)).toEqual([
			{ text: '', done: false, indent: 0 },
			{ text: 'Milk', done: true, indent: 0 }
		]);
	});

	it('pastes several lines as several rows', () => {
		const edit = insertText(parseRows('ab', 'text'), 0, 1, 1, 'one\r\ntwo\nthree');
		expect(shape(edit.rows).map((row) => row.text)).toEqual(['aone', 'two', 'threeb']);
		expect(edit.focus).toEqual({ id: edit.rows[2].id, offset: 5 });
	});
});

describe('indentRow and outdentRow', () => {
	const list = () => parseRows('- [ ] A\n- [ ] B\n  - [ ] B1\n- [ ] C', 'checklist');

	it('indents a row under the one above', () => {
		const edit = indentRow(list(), 3, 1);
		expect(edit?.rows[3].indent).toBe(1);
		expect(edit?.focus).toEqual({ id: edit?.rows[3].id, offset: 1 });
	});

	it('never indents the first row, a sub-task, or a row with sub-tasks', () => {
		expect(indentRow(list(), 0, 0)).toBeNull();
		expect(indentRow(list(), 2, 0)).toBeNull();
		expect(indentRow(list(), 1, 0)).toBeNull();
	});

	it('outdents a sub-task, and does nothing to a top-level row', () => {
		expect(outdentRow(list(), 2, 0)?.rows[2].indent).toBe(0);
		expect(outdentRow(list(), 1, 0)).toBeNull();
	});
});

describe('removeRow and mergeWithPrevious', () => {
	it('removes a row and puts the caret at the end of the row above', () => {
		const rows = parseRows('Milk\n\nBread', 'text');
		const edit = removeRow(rows, 1);
		expect(shape(edit?.rows ?? []).map((row) => row.text)).toEqual(['Milk', 'Bread']);
		expect(edit?.focus).toEqual({ id: rows[0].id, offset: 4 });
	});

	it('keeps the last row', () => {
		expect(removeRow(parseRows('', 'text'), 0)).toBeNull();
	});

	it('promotes a sub-task that would end up first', () => {
		const rows = parseRows('- [ ] \n  - [ ] Milk', 'checklist');
		expect(removeRow(rows, 0)?.rows[0].indent).toBe(0);
	});

	it('joins a row onto the end of the one above', () => {
		const rows = parseRows('Milk\nBread', 'text');
		const edit = mergeWithPrevious(rows, 1);
		expect(shape(edit?.rows ?? []).map((row) => row.text)).toEqual(['MilkBread']);
		expect(edit?.focus).toEqual({ id: rows[0].id, offset: 4 });
		expect(mergeWithPrevious(rows, 0)).toBeNull();
	});
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `bun run test`
Expected: FAIL, `insertText is not a function` (or a missing-export error).

- [ ] **Step 3: Add the edits to `src/lib/rows.ts`**

```ts
/** New rows, plus the row and character the caret should land on. */
export type Edit = { rows: Row[]; focus: { id: number; offset: number } };

function replaceRow(rows: Row[], i: number, row: Row): Row[] {
	return rows.map((existing, j) => (j === i ? row : existing));
}

/** Replaces characters start..end of row i with text. Line breaks in the text split the row. */
export function insertText(rows: Row[], i: number, start: number, end: number, text: string): Edit {
	const row = rows[i];
	const lines = text.replace(/\r\n?/g, '\n').split('\n');
	const before = row.text.slice(0, start);
	const after = row.text.slice(end);

	if (lines.length === 1) {
		const updated = { ...row, text: before + lines[0] + after };
		return {
			rows: replaceRow(rows, i, updated),
			focus: { id: row.id, offset: before.length + lines[0].length }
		};
	}

	const lastLine = lines[lines.length - 1];
	const first = { ...row, text: before + lines[0] };
	const middle = lines.slice(1, -1).map((line) => newRow(line, row.indent));
	const last = newRow(lastLine + after, row.indent);
	// Enter at the very start of a ticked row opens an empty row above it;
	// the tick stays with the words.
	if (first.text === '' && row.done) {
		first.done = false;
		last.done = true;
	}
	return {
		rows: [...rows.slice(0, i), first, ...middle, last, ...rows.slice(i + 1)],
		focus: { id: last.id, offset: lastLine.length }
	};
}

/** Makes row i a sub-task of the row above. */
export function indentRow(rows: Row[], i: number, offset: number): Edit | null {
	const row = rows[i];
	const hasSubTasks = rows[i + 1]?.indent === 1;
	if (i === 0 || row.indent === 1 || hasSubTasks) return null;
	return { rows: replaceRow(rows, i, { ...row, indent: 1 }), focus: { id: row.id, offset } };
}

export function outdentRow(rows: Row[], i: number, offset: number): Edit | null {
	const row = rows[i];
	if (row.indent === 0) return null;
	return { rows: replaceRow(rows, i, { ...row, indent: 0 }), focus: { id: row.id, offset } };
}

/** Deletes row i (used for Backspace in an empty row). */
export function removeRow(rows: Row[], i: number): Edit | null {
	if (rows.length === 1) return null;
	const target = i > 0 ? rows[i - 1] : rows[1];
	const remaining = rows.filter((_, j) => j !== i);
	// A sub-task left at the top has no parent any more.
	if (remaining[0].indent === 1) remaining[0] = { ...remaining[0], indent: 0 };
	return {
		rows: remaining,
		focus: { id: target.id, offset: i > 0 ? target.text.length : 0 }
	};
}

/** Joins row i onto the end of the row above (Backspace at the start of a row). */
export function mergeWithPrevious(rows: Row[], i: number): Edit | null {
	if (i === 0) return null;
	const previous = rows[i - 1];
	const merged = { ...previous, text: previous.text + rows[i].text };
	return {
		rows: [...rows.slice(0, i - 1), merged, ...rows.slice(i + 1)],
		focus: { id: previous.id, offset: previous.text.length }
	};
}
```

- [ ] **Step 4: Run the tests to see them pass**

Run: `bun run test`
Expected: PASS, all tests.

- [ ] **Step 5: Commit**

```bash
bun run check
bun run lint >/dev/null 2>&1 && echo LINT OK
git add src/lib/rows.ts src/lib/rows.test.ts
git commit -m "Row edits: split, paste, indent, outdent, remove and merge rows"
```

---

### Task 3: Finding links, and the opener plugin

**Tauri concepts:**

- **The opener plugin** opens URLs and files with the system's default app. Like the SQL plugin, it has a Rust half and a JS half whose versions must match.
- **`tauri add`** installs both halves at matching versions, registers the plugin in `lib.rs`, and grants its default permission to the `main` window's capability. We add the same permission to the note capability by hand.
- **`opener:default`** allows opening `http`, `https`, `mailto` and `tel` URLs, and nothing else, so a note can't launch a program.

**Files:**

- Create: `src/lib/links.ts`
- Test: `src/lib/links.test.ts`
- Modify (via `tauri add`): `package.json`, `bun.lock`, `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock`, `src-tauri/src/lib.rs`, `src-tauri/capabilities/default.json`
- Modify: `src-tauri/capabilities/notes.json`

**Interfaces:**

- Produces:
  - `type Link = { start: number; end: number; url: string }` (`start`/`end` are character offsets in the line; `end` is exclusive)
  - `findLinks(text: string): Link[]`
  - `linkAt(links: Link[], offset: number): Link | undefined`
  - The JS function `openUrl(url)` from `@tauri-apps/plugin-opener`.

- [ ] **Step 1: Write the failing tests**

`src/lib/links.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { findLinks, linkAt } from './links';

describe('findLinks', () => {
	it('finds http and https URLs with their positions', () => {
		expect(findLinks('Read https://v2.tauri.app/start/ first')).toEqual([
			{ start: 5, end: 32, url: 'https://v2.tauri.app/start/' }
		]);
	});

	it('adds https to www. links', () => {
		expect(findLinks('see www.example.com')).toEqual([
			{ start: 4, end: 19, url: 'https://www.example.com' }
		]);
	});

	it('leaves sentence punctuation out of the link', () => {
		expect(findLinks('Go to http://a.io/x.').map((link) => link.url)).toEqual(['http://a.io/x']);
		expect(findLinks('(see https://a.io)').map((link) => link.url)).toEqual(['https://a.io']);
	});

	it('finds several links and ignores plain words', () => {
		expect(findLinks('a https://a.io b https://b.io c').length).toBe(2);
		expect(findLinks('no links here, just a.dot')).toEqual([]);
	});
});

describe('linkAt', () => {
	const links = findLinks('x https://a.io y');

	it('finds the link a character offset falls in', () => {
		expect(linkAt(links, 2)?.url).toBe('https://a.io');
		expect(linkAt(links, 13)?.url).toBe('https://a.io');
	});

	it('is undefined outside every link', () => {
		expect(linkAt(links, 0)).toBeUndefined();
		expect(linkAt(links, 14)).toBeUndefined();
	});
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `bun run test`
Expected: FAIL, `Failed to resolve import "./links"`.

- [ ] **Step 3: Write `src/lib/links.ts`**

```ts
export type Link = { start: number; end: number; url: string };

const URL_PATTERN = /\bhttps?:\/\/[^\s<>"]+|\bwww\.[^\s<>"]+/gi;
// Punctuation that usually ends the sentence, not the URL.
const TRAILING = /[.,;:!?)\]'"]+$/;

/** Every URL in a line of text, with its character range. */
export function findLinks(text: string): Link[] {
	return [...text.matchAll(URL_PATTERN)].map((match) => {
		const raw = match[0].replace(TRAILING, '');
		const url = raw.toLowerCase().startsWith('www.') ? `https://${raw}` : raw;
		const start = match.index ?? 0;
		return { start, end: start + raw.length, url };
	});
}

export function linkAt(links: Link[], offset: number): Link | undefined {
	return links.find((link) => offset >= link.start && offset < link.end);
}
```

- [ ] **Step 4: Run the tests to see them pass**

Run: `bun run test`
Expected: PASS, all tests.

- [ ] **Step 5: Add the opener plugin**

```bash
bun tauri add opener
```

Expected output: it installs `@tauri-apps/plugin-opener` and `tauri-plugin-opener`, adds `.plugin(tauri_plugin_opener::init())` to `src-tauri/src/lib.rs`, and adds `"opener:default"` to `src-tauri/capabilities/default.json`. Check that:

- the crate and npm versions match on major and minor (`grep opener package.json src-tauri/Cargo.toml`);
- Cargo resolved it against Tauri `~2.12.7`. If the newest plugin needs a newer Tauri, pin the plugin crate to the newest version that accepts 2.12 and the npm package to the same major.minor.

Then add `"opener:default"` to the `permissions` list in `src-tauri/capabilities/notes.json`.

- [ ] **Step 6: Compile and commit**

In PowerShell, from `src-tauri`: `cargo clippy --all-targets -- -D warnings`. Expected: no warnings. If `tauri add` wrote 4-space Rust, run `cargo fmt` (the `rustfmt.toml` keeps 2 spaces).

```bash
bun run check
bun run lint >/dev/null 2>&1 && echo LINT OK
git add src/lib/links.ts src/lib/links.test.ts package.json bun.lock src-tauri
git commit -m "Find links in note text; add the opener plugin"
```

---

### Task 4: Debounce flush and cancel, and the `note:changed` event

**Tauri concepts:**

- **Events** are messages any window can broadcast and any window can listen for. `emit(name, payload)` sends to every window; `listen(name, handler)` receives, and returns a function that stops listening. Events need only `core:event:default`, already in `core:default`.
- **The sender's label** goes in the payload, so a window can ignore its own announcements.

**Files:**

- Modify: `src/lib/note-window.ts`
- Modify: `src/lib/note-window.test.ts`
- Create: `src/lib/sync.ts`

**Interfaces:**

- Produces:
  - `type Debounced = (() => void) & { flush(): void; cancel(): void }`; `debounce(fn, ms): Debounced`. `flush()` runs a pending call now; `cancel()` drops it.
  - `announceChange(id: string): Promise<void>`
  - `onNoteChanged(handler: (id: string) => void): Promise<() => void>` (ignores the calling window's own events)

- [ ] **Step 1: Add the failing tests**

Append inside the `describe('debounce', …)` block of `src/lib/note-window.test.ts`:

```ts
it('flush runs a waiting call at once, and only once', () => {
	vi.useFakeTimers();
	const fn = vi.fn();
	const later = debounce(fn, 400);

	later();
	later.flush();
	expect(fn).toHaveBeenCalledOnce();
	vi.advanceTimersByTime(400);
	expect(fn).toHaveBeenCalledOnce();
	later.flush();
	expect(fn).toHaveBeenCalledOnce();
});

it('cancel drops a waiting call', () => {
	vi.useFakeTimers();
	const fn = vi.fn();
	const later = debounce(fn, 400);

	later();
	later.cancel();
	vi.advanceTimersByTime(400);
	expect(fn).not.toHaveBeenCalled();
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `bun run test`
Expected: FAIL, `later.flush is not a function`.

- [ ] **Step 3: Replace `debounce` in `src/lib/note-window.ts`**

```ts
export type Debounced = (() => void) & { flush(): void; cancel(): void };

/** Wraps fn so it runs once, ms after the last call. flush() runs a waiting call now; cancel() drops it. */
export function debounce(fn: () => void, ms: number): Debounced {
	let timer: ReturnType<typeof setTimeout> | undefined;
	const run = () => {
		timer = undefined;
		fn();
	};
	const later = () => {
		clearTimeout(timer);
		timer = setTimeout(run, ms);
	};
	return Object.assign(later, {
		flush() {
			if (timer === undefined) return;
			clearTimeout(timer);
			run();
		},
		cancel() {
			clearTimeout(timer);
			timer = undefined;
		}
	});
}
```

- [ ] **Step 4: Write `src/lib/sync.ts`**

```ts
import { emit, listen } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';

// After saving a note, a window announces it; the others reload it.
// The sender's label lets each window skip its own announcements.

type NoteChanged = { id: string; from: string };

export function announceChange(id: string): Promise<void> {
	const payload: NoteChanged = { id, from: getCurrentWindow().label };
	return emit('note:changed', payload);
}

/** Calls handler with the id of every note another window changes. Resolves to a stop function. */
export function onNoteChanged(handler: (id: string) => void): Promise<() => void> {
	const me = getCurrentWindow().label;
	return listen<NoteChanged>('note:changed', ({ payload }) => {
		if (payload.from !== me) handler(payload.id);
	});
}
```

- [ ] **Step 5: Run the tests, check and commit**

```bash
bun run test
bun run check
bun run lint >/dev/null 2>&1 && echo LINT OK
git add src/lib/note-window.ts src/lib/note-window.test.ts src/lib/sync.ts
git commit -m "Debounce gains flush and cancel; the note:changed event"
```

Expected: all tests pass.

---

### Task 5: The row editor

**Files:**

- Create: `src/lib/editor/RowEditor.svelte`

**Interfaces:**

- Consumes: everything in `src/lib/rows.ts`; `findLinks`, `linkAt` from `src/lib/links.ts`; `openUrl` from `@tauri-apps/plugin-opener`.
- Produces: `<RowEditor kind={NoteKind} content={string} onchange={(content: string) => void} />`. It reads `kind` and `content` once when it mounts; to load different content, the parent remounts it with `{#key}`. It calls `onchange` with the serialized content after every change. It expects a CSS variable `--paper` (the note's paper colour) from an ancestor, for the tick inside a checked box.

- [ ] **Step 1: Write `src/lib/editor/RowEditor.svelte`**

```svelte
<script lang="ts">
	import { tick, untrack } from 'svelte';
	import { openUrl } from '@tauri-apps/plugin-opener';
	import CheckIcon from '~icons/mage/check';
	import { findLinks, linkAt, type Link } from '../links';
	import type { NoteKind } from '../notes';
	import {
		indentRow,
		insertText,
		mergeWithPrevious,
		outdentRow,
		parseRows,
		progress,
		removeRow,
		serializeRows,
		toggleRow,
		type Edit,
		type Row
	} from '../rows';

	type Props = {
		kind: NoteKind;
		content: string;
		onchange: (content: string) => void;
	};

	let { kind, content, onchange }: Props = $props();

	// The editor owns its rows from here on. The parent remounts it to load
	// other content, so reading the props once (untracked) is intended.
	const initial = untrack(() => parseRows(content, kind));
	let rows: Row[] = $state(initial);
	let lastSent = untrack(() => serializeRows(initial, kind));
	const checklist = $derived(kind === 'checklist');
	let list: HTMLElement | undefined = $state();

	// After every change: repaint the link underlines and report new content.
	$effect(() => {
		const next = serializeRows(rows, kind);
		paintLinks();
		if (next !== lastSent) {
			lastSent = next;
			onchange(next);
		}
	});

	/** Character offsets of the selection inside a row's span. */
	function selectionIn(span: HTMLElement): [number, number] {
		const selection = getSelection();
		if (!selection?.rangeCount) return [0, 0];
		const range = selection.getRangeAt(0);
		const measure = (node: Node, offset: number) => {
			const before = document.createRange();
			before.selectNodeContents(span);
			before.setEnd(node, offset);
			return before.toString().length;
		};
		return [
			measure(range.startContainer, range.startOffset),
			measure(range.endContainer, range.endOffset)
		];
	}

	/** Applies a structural edit, then puts the caret where it says. */
	async function apply(edit: Edit | null) {
		if (!edit) return;
		rows = edit.rows;
		await tick();
		const span = list?.querySelector<HTMLElement>(`[data-row-id="${edit.focus.id}"]`);
		if (!span) return;
		span.focus();
		const node = span.firstChild ?? span;
		const offset = Math.min(edit.focus.offset, node.textContent?.length ?? 0);
		getSelection()?.collapse(node, offset);
	}

	// The caret's line inside a wrapped row, for moving between rows with the arrows.
	function caretRect(): DOMRect | undefined {
		const selection = getSelection();
		return selection?.rangeCount ? selection.getRangeAt(0).getClientRects()[0] : undefined;
	}

	function onFirstLine(span: HTMLElement): boolean {
		const caret = caretRect();
		return !caret || caret.top - span.getBoundingClientRect().top < caret.height / 2;
	}

	function onLastLine(span: HTMLElement): boolean {
		const caret = caretRect();
		return !caret || span.getBoundingClientRect().bottom - caret.bottom < caret.height / 2;
	}

	function onkeydown(event: KeyboardEvent, i: number) {
		const span = event.currentTarget as HTMLElement;
		const row = rows[i];
		const [start, end] = selectionIn(span);
		const collapsed = start === end;

		if (event.key === 'Enter') {
			event.preventDefault();
			// Enter on an empty sub-task steps it back out, like most list editors.
			if (row.text === '' && row.indent === 1) void apply(outdentRow(rows, i, 0));
			else void apply(insertText(rows, i, start, end, '\n'));
		} else if (event.key === 'Tab') {
			event.preventDefault();
			void apply(event.shiftKey ? outdentRow(rows, i, start) : indentRow(rows, i, start));
		} else if (event.key === 'Backspace' && collapsed && start === 0) {
			if (row.text === '') {
				event.preventDefault();
				void apply(removeRow(rows, i));
			} else if (row.indent === 1) {
				event.preventDefault();
				void apply(outdentRow(rows, i, 0));
			} else if (i > 0) {
				event.preventDefault();
				void apply(mergeWithPrevious(rows, i));
			}
		} else if (event.key === 'ArrowUp' && i > 0 && onFirstLine(span)) {
			event.preventDefault();
			void apply({ rows, focus: { id: rows[i - 1].id, offset: start } });
		} else if (event.key === 'ArrowDown' && i < rows.length - 1 && onLastLine(span)) {
			event.preventDefault();
			void apply({ rows, focus: { id: rows[i + 1].id, offset: start } });
		}
	}

	function onpaste(event: ClipboardEvent, i: number) {
		event.preventDefault();
		const text = event.clipboardData?.getData('text/plain') ?? '';
		const [start, end] = selectionIn(event.currentTarget as HTMLElement);
		void apply(insertText(rows, i, start, end, text));
	}

	// Links: the CSS Custom Highlight API underlines character ranges without
	// touching the DOM, so typing and the caret are never disturbed.
	function rangeOf(span: HTMLElement, link: Link): Range | undefined {
		const node = span.firstChild;
		if (!(node instanceof Text) || link.end > node.length) return undefined;
		const range = new Range();
		range.setStart(node, link.start);
		range.setEnd(node, link.end);
		return range;
	}

	function paintLinks() {
		if (!list) return;
		const ranges: Range[] = [];
		for (const span of list.querySelectorAll<HTMLElement>('[data-row-id]')) {
			// Typing can leave a row as several text nodes; ranges need one.
			span.normalize();
			for (const link of findLinks(span.textContent ?? '')) {
				const range = rangeOf(span, link);
				if (range) ranges.push(range);
			}
		}
		CSS.highlights.set('note-link', new Highlight(...ranges));
	}

	function linkUnder(event: MouseEvent, row: Row): Link | undefined {
		const span = event.currentTarget as HTMLElement;
		const position = document.caretPositionFromPoint(event.clientX, event.clientY);
		if (!position || !span.contains(position.offsetNode)) return undefined;
		return linkAt(findLinks(row.text), position.offset);
	}

	function onmousemove(event: MouseEvent, row: Row) {
		const span = event.currentTarget as HTMLElement;
		const link = linkUnder(event, row);
		span.title = link ? 'Ctrl+click to open' : '';
		const range = link && rangeOf(span, link);
		if (range) {
			const hovered = new Highlight(range);
			hovered.priority = 1;
			CSS.highlights.set('note-link-hover', hovered);
		} else {
			CSS.highlights.delete('note-link-hover');
		}
	}

	function onclick(event: MouseEvent, row: Row) {
		if (!event.ctrlKey) return;
		const link = linkUnder(event, row);
		if (!link) return;
		event.preventDefault();
		void openUrl(link.url);
	}
</script>

<div bind:this={list} class="flex flex-col">
	{#each rows as row, i (row.id)}
		{@const count = checklist ? progress(rows, i) : null}
		<div class={['flex items-start gap-2 py-0.5', row.indent && (checklist ? 'pl-6' : 'pl-4')]}>
			{#if checklist}
				<button
					type="button"
					role="checkbox"
					aria-checked={row.done}
					aria-label={row.text || 'Empty task'}
					class={[
						'mt-0.5 grid size-4 shrink-0 place-items-center rounded-xs border-[1.5px] border-note-ink',
						row.done && 'bg-note-ink'
					]}
					onclick={() => (rows = toggleRow(rows, i))}
				>
					{#if row.done}<CheckIcon class="size-3 text-(--paper)" />{/if}
				</button>
			{/if}
			<span
				data-row-id={row.id}
				data-placeholder={rows.length === 1
					? checklist
						? 'Add a task'
						: 'Write something'
					: undefined}
				contenteditable="plaintext-only"
				role="textbox"
				tabindex="0"
				bind:textContent={row.text}
				class={[
					'min-w-0 flex-1 break-words whitespace-pre-wrap outline-none',
					checklist && row.done && 'line-through opacity-60'
				]}
				onkeydown={(event) => onkeydown(event, i)}
				onpaste={(event) => onpaste(event, i)}
				onmousemove={(event) => onmousemove(event, row)}
				onmouseleave={() => CSS.highlights.delete('note-link-hover')}
				onclick={(event) => onclick(event, row)}
			></span>
			{#if count}
				<span class="type-caption tabular-nums opacity-60">{count.done}/{count.total}</span>
			{/if}
		</div>
	{/each}
</div>

<style>
	[data-placeholder]:empty::before {
		content: attr(data-placeholder);
		opacity: 0.45;
	}

	/* DESIGN.md links: note ink, 1px underline, thicker on hover. */
	:global(::highlight(note-link)) {
		text-decoration: underline 1px;
		text-underline-offset: 2px;
	}

	:global(::highlight(note-link-hover)) {
		text-decoration: underline 2px;
		text-underline-offset: 2px;
	}
</style>
```

- [ ] **Step 2: Run the autofixer**

```bash
npx -y @sveltejs/mcp svelte-autofixer ./src/lib/editor/RowEditor.svelte
```

Expected: `issues: []`. The spans have `outline-none` on purpose: an editable span always matches `:focus-visible`, so the app's focus ring would circle the line you're typing in. The checkboxes keep the ring.

If `bun run check` doesn't know `document.caretPositionFromPoint` (it's new in TypeScript's DOM types), use `document.caretRangeFromPoint(x, y)` instead and read `startContainer`/`startOffset` from the range.

- [ ] **Step 3: Check and commit**

```bash
bun run check
bun run lint >/dev/null 2>&1 && echo LINT OK
git add src/lib/editor/RowEditor.svelte
git commit -m "RowEditor: rows with Enter, Tab, Backspace and arrows; ticks; Ctrl+click links"
```

(It isn't on screen yet; Task 7 puts it in the note.)

---

### Task 6: Popover, colour picker and ⋯ menu

**Files:**

- Create: `src/lib/ui/Popover.svelte`
- Create: `src/lib/ui/ColorPicker.svelte`
- Create: `src/lib/ui/NoteMenu.svelte`

**Interfaces:**

- Consumes: `NoteHeaderButton` (chunk 3), `NoteColor` from `src/lib/notes.ts`.
- Produces:
  - `<Popover id anchor bind:element>{children}</Popover>`: a `popover` panel positioned under the element whose CSS `anchor-name` is `anchor`, right edges aligned. `element` is bindable so the owner can call `hidePopover()`.
  - `<ColorPicker value={NoteColor} onpick={(color: NoteColor) => void} />`: the header's colour button plus its swatches.
  - `<NoteMenu ontrash={() => void} />`: the header's ⋯ button plus its menu.

- [ ] **Step 1: Write `src/lib/ui/Popover.svelte`**

```svelte
<script lang="ts">
	import type { Snippet } from 'svelte';

	type Props = {
		id: string;
		/** The CSS anchor-name of the button that opens it, e.g. "--color-button". */
		anchor: string;
		element?: HTMLElement;
		children: Snippet;
	};

	let { id, anchor, element = $bindable(), children }: Props = $props();
</script>

<!-- The browser's popover: it closes on Escape and on a click outside, and
     sits above everything. Inside a note's drag region, "false" keeps a press
     on the panel from dragging the window. -->
<div
	bind:this={element}
	{id}
	popover="auto"
	data-tauri-drag-region="false"
	class="popover m-0 rounded-lg bg-surface p-1.5 text-ink shadow-floating"
	style:position-anchor={anchor}
>
	{@render children()}
</div>

<style>
	/* Below the button, right edges aligned (CSS anchor positioning). */
	.popover {
		inset: auto;
		top: anchor(bottom);
		right: anchor(right);
		margin-top: 4px;
		/* DESIGN.md: 160ms fade plus 4px rise in, 100ms fade out. */
		transition:
			opacity 100ms ease-out,
			translate 100ms ease-out,
			display 100ms allow-discrete,
			overlay 100ms allow-discrete;
	}

	.popover:not(:popover-open) {
		opacity: 0;
		translate: 0 4px;
	}

	.popover:popover-open {
		transition-duration: 160ms;
	}

	@starting-style {
		.popover:popover-open {
			opacity: 0;
			translate: 0 4px;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.popover,
		.popover:not(:popover-open) {
			translate: none;
		}
	}
</style>
```

- [ ] **Step 2: Write `src/lib/ui/ColorPicker.svelte`**

```svelte
<script lang="ts">
	import type { NoteColor } from '../notes';
	import NoteHeaderButton from './NoteHeaderButton.svelte';
	import Popover from './Popover.svelte';
	import ColorSwatchIcon from '~icons/mage/color-swatch';
	import CheckIcon from '~icons/mage/check';

	type Props = { value: NoteColor; onpick: (color: NoteColor) => void };

	let { value, onpick }: Props = $props();

	const colors: NoteColor[] = ['yellow', 'mint', 'sky', 'pink', 'lilac', 'peach'];
	const name = (color: NoteColor) => color[0].toUpperCase() + color.slice(1);
	let panel: HTMLElement | undefined = $state();

	function pick(color: NoteColor) {
		panel?.hidePopover();
		if (color !== value) onpick(color);
	}
</script>

<NoteHeaderButton label="Colour" popovertarget="color-picker" style="anchor-name: --color-button">
	<ColorSwatchIcon class="size-3.5" />
</NoteHeaderButton>

<Popover id="color-picker" anchor="--color-button" bind:element={panel}>
	<!-- DESIGN.md colour picker: six 20px swatches, the current one ringed in
	     note ink with a check on top. -->
	<div class="flex gap-1.5">
		{#each colors as color (color)}
			<button
				type="button"
				aria-label={name(color)}
				title={name(color)}
				aria-pressed={color === value}
				class={[
					'grid size-5 place-items-center rounded-sm text-note-ink shadow-[0_0_0_1px_rgba(0,0,0,0.08)]',
					color === value && 'ring-[1.5px] ring-note-ink'
				]}
				style:background="var(--paper-{color})"
				onclick={() => pick(color)}
			>
				{#if color === value}<CheckIcon class="size-3" />{/if}
			</button>
		{/each}
	</div>
</Popover>
```

- [ ] **Step 3: Write `src/lib/ui/NoteMenu.svelte`**

```svelte
<script lang="ts">
	import NoteHeaderButton from './NoteHeaderButton.svelte';
	import Popover from './Popover.svelte';
	import DotsHorizontalIcon from '~icons/mage/dots-horizontal';
	import TrashIcon from '~icons/mage/trash';

	type Props = { ontrash: () => void };

	let { ontrash }: Props = $props();

	let panel: HTMLElement | undefined = $state();

	function trash() {
		panel?.hidePopover();
		ontrash();
	}
</script>

<NoteHeaderButton label="More" popovertarget="note-menu" style="anchor-name: --menu-button">
	<DotsHorizontalIcon class="size-3.5" />
</NoteHeaderButton>

<Popover id="note-menu" anchor="--menu-button" bind:element={panel}>
	<!-- DESIGN.md popover menu items: 32px, rounded fill on hover. -->
	<button
		type="button"
		class="flex h-8 w-full items-center gap-2 rounded-sm px-2 type-body whitespace-nowrap transition-colors duration-120 ease-out hover:bg-fill"
		onclick={trash}
	>
		<TrashIcon class="size-4 text-ink-subtle" /> Move to Trash
	</button>
</Popover>
```

- [ ] **Step 4: Run the autofixer on all three**

```bash
for f in Popover ColorPicker NoteMenu; do npx -y @sveltejs/mcp svelte-autofixer ./src/lib/ui/$f.svelte; done
```

Expected: `issues: []` each time.

- [ ] **Step 5: Check and commit**

```bash
bun run check
bun run lint >/dev/null 2>&1 && echo LINT OK
git add src/lib/ui/Popover.svelte src/lib/ui/ColorPicker.svelte src/lib/ui/NoteMenu.svelte
git commit -m "Popover, colour picker and the note's ... menu"
```

---

### Task 7: Put it all in the note window

**Tauri concept:** the save-and-announce loop. A note saves through SQLite, then emits `note:changed`. Every other window hears it: an unfocused note reloads itself, and `/dev/storage` re-reads its lists. The focused window never reloads, so text you're typing is never replaced under you.

**Files:**

- Modify: `src/routes/note/[id]/+page.svelte`
- Modify: `src/routes/dev/storage/+page.svelte`

**Interfaces:**

- Consumes: `RowEditor` (Task 5), `ColorPicker`, `NoteMenu` (Task 6), `announceChange`, `onNoteChanged` (Task 4), `convertContent` (Task 1), `debounce` with `flush`/`cancel` (Task 4), `trashNote`, `type NoteChanges`, `type NoteColor` from `src/lib/notes.ts`.

- [ ] **Step 1: Rewrite `src/routes/note/[id]/+page.svelte`**

```svelte
<script lang="ts">
	import { onMount } from 'svelte';
	import { getCurrentWindow, PhysicalPosition, PhysicalSize } from '@tauri-apps/api/window';
	import { db } from '#lib/db.ts';
	import {
		getNote,
		trashNote,
		updateNote,
		type Note,
		type NoteChanges,
		type NoteColor
	} from '#lib/notes.ts';
	import { debounce, otherLayer, savedPlacement, setNoteLayer } from '#lib/note-window.ts';
	import { convertContent } from '#lib/rows.ts';
	import { announceChange, onNoteChanged } from '#lib/sync.ts';
	import RowEditor from '#lib/editor/RowEditor.svelte';
	import NoteHeaderButton from '#lib/ui/NoteHeaderButton.svelte';
	import ColorPicker from '#lib/ui/ColorPicker.svelte';
	import NoteMenu from '#lib/ui/NoteMenu.svelte';
	import NoteTextIcon from '~icons/mage/note-text';
	import ChecklistNoteIcon from '~icons/mage/checklist-note';
	import PinIcon from '~icons/mage/pin';
	import PinFillIcon from '~icons/mage/pin-fill';
	import MultiplyIcon from '~icons/mage/multiply';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();

	const appWindow = getCurrentWindow();
	let note: Note | null = $state(null);
	let focused = $state(false);
	// Bumped to remount the editor with fresh content.
	let revision = $state(0);
	// Both header button groups fade together.
	const fade = $derived([
		'transition-opacity duration-150',
		focused ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
	]);

	// Save, then tell the other windows.
	async function persist(changes: NoteChanges) {
		await updateNote(db, params.id, changes);
		await announceChange(params.id);
	}

	const saveContent = debounce(() => {
		if (note) void persist({ content: note.content });
	}, 300);

	// Moves and resizes fire many events; save once the window settles.
	const saveGeometry = debounce(() => void saveRect(), 400);

	async function saveRect() {
		const position = await appWindow.outerPosition();
		const size = await appWindow.innerSize();
		const scale = await appWindow.scaleFactor();
		await updateNote(db, params.id, {
			x: position.x,
			y: position.y,
			width: size.width,
			height: size.height,
			scale
		});
	}

	// Rust opened this window hidden. Put it where it was, then show it.
	async function setUp() {
		note = await getNote(db, params.id);
		if (!note || !note.visible || note.deletedAt !== null) {
			await appWindow.destroy();
			return;
		}

		const placement = savedPlacement(note);
		if (placement) {
			await appWindow.setPosition(new PhysicalPosition(placement.x, placement.y));
			await appWindow.setSize(new PhysicalSize(placement.width, placement.height));
		}
		await setNoteLayer(note.layer);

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
	}

	// Another window changed this note.
	async function reload() {
		const fresh = await getNote(db, params.id);
		if (!fresh || !fresh.visible || fresh.deletedAt !== null) {
			await appWindow.destroy();
			return;
		}
		if (fresh.layer !== note?.layer) await setNoteLayer(fresh.layer);
		note = fresh;
		revision += 1;
	}

	function contentChanged(content: string) {
		if (!note) return;
		note.content = content;
		saveContent();
	}

	async function toggleKind() {
		if (!note) return;
		const kind = note.kind === 'text' ? 'checklist' : 'text';
		note.content = convertContent(note.content, note.kind, kind);
		note.kind = kind;
		revision += 1;
		saveContent.cancel();
		await persist({ kind, content: note.content });
	}

	async function pickColor(color: NoteColor) {
		if (!note) return;
		note.color = color;
		await persist({ color });
	}

	async function togglePin() {
		if (!note) return;
		const layer = otherLayer(note.layer);
		await setNoteLayer(layer);
		note.layer = layer;
		await persist({ layer });
	}

	// × hides the note: it stays in the Dashboard, and its window is destroyed
	// so it stops using memory. Unsaved text goes in the same write.
	async function hide() {
		if (!note) return;
		saveContent.cancel();
		await persist({ visible: false, content: note.content });
		await appWindow.destroy();
	}

	async function moveToTrash() {
		if (!note) return;
		saveContent.cancel();
		await updateNote(db, params.id, { content: note.content });
		await trashNote(db, params.id);
		await announceChange(params.id);
		await appWindow.destroy();
	}

	onMount(() => {
		void setUp();
	});
</script>

<div class="group h-screen p-2">
	{#if note}
		<article
			class="flex h-full flex-col overflow-hidden rounded-md bg-(--paper) text-note-ink shadow-note"
			style:--paper="var(--paper-{note.color})"
		>
			<!-- "deep": a press anywhere in the header drags the window; the
			     buttons inside still click. -->
			<header
				data-tauri-drag-region="deep"
				class="flex h-5.5 shrink-0 items-center justify-between bg-note-header pr-0.5 pl-0.5"
			>
				<!-- DESIGN.md: the buttons fade in while the pointer is over the note
				     or the note has focus. The drag region always works. -->
				<div class={['flex', fade]}>
					<NoteHeaderButton
						label={note.kind === 'text' ? 'Switch to checklist' : 'Switch to text'}
						onclick={() => void toggleKind()}
					>
						{#if note.kind === 'text'}
							<NoteTextIcon class="size-3.5" />
						{:else}
							<ChecklistNoteIcon class="size-3.5" />
						{/if}
					</NoteHeaderButton>
				</div>
				<div class={['flex gap-0.5', fade]}>
					<ColorPicker value={note.color} onpick={(color) => void pickColor(color)} />
					<NoteHeaderButton
						label="Keep on top"
						aria-pressed={note.layer === 'top'}
						onclick={() => void togglePin()}
					>
						{#if note.layer === 'top'}
							<PinFillIcon class="size-3.5" />
						{:else}
							<PinIcon class="size-3.5" />
						{/if}
					</NoteHeaderButton>
					<NoteMenu ontrash={() => void moveToTrash()} />
					<NoteHeaderButton label="Hide" onclick={() => void hide()}>
						<MultiplyIcon class="size-3.5" />
					</NoteHeaderButton>
				</div>
			</header>
			<div class="flex-1 overflow-auto px-3.5 pt-2 pb-3.5 type-note-body">
				{#key revision}
					<RowEditor kind={note.kind} content={note.content} onchange={contentChanged} />
				{/key}
			</div>
		</article>
	{/if}
</div>

<style>
	/* The window is transparent; only the paper should show. */
	:global(html),
	:global(body) {
		background: transparent;
	}
</style>
```

The header's left padding drops from 8px (`pl-2`) to 2px (`pl-0.5`) so the kind toggle sits in the corner the way hide does on the right.

- [ ] **Step 2: Refresh `/dev/storage` on `note:changed`**

In `src/routes/dev/storage/+page.svelte`:

- Add `import { onNoteChanged } from '#lib/sync.ts';`.
- Replace the `onMount` block with:

```ts
onMount(() => {
	void run();
	// Re-read whenever a note window saves (edits, hide, Trash, colour).
	const stop = onNoteChanged(() => void run());
	return () => void stop.then((unlisten) => unlisten());
});
```

- Delete the `<svelte:window onfocus=…>` line and its comment: the event replaces it.

- [ ] **Step 3: Autofix, check, test**

```bash
npx -y @sveltejs/mcp svelte-autofixer "./src/routes/note/[id]/+page.svelte"
npx -y @sveltejs/mcp svelte-autofixer ./src/routes/dev/storage/+page.svelte
bun run check
bun run lint >/dev/null 2>&1 && echo LINT OK
bun run test
```

Expected: no issues, 0 errors, `LINT OK`, all tests pass.

- [ ] **Step 4: Run the editor checklist in `bun tauri dev`**

Open two notes from `/dev/storage`. For each line, note pass or fail:

1. **Typing:** type a few lines in a text note; Enter makes new lines; Backspace at the start of a line joins it to the one above; Backspace in an empty line removes it; ↑ and ↓ move between lines, including through a line that wraps.
2. **Paste** three lines of text from elsewhere: they become three rows.
3. **Switch to checklist** (header, left): each non-empty line becomes an unticked task. Switch back: the words stay, the boxes go.
4. **Checklist keys:** Tab makes a sub-task, Shift+Tab undoes it, Tab does nothing on the first task or on a task that has sub-tasks; Enter on an empty sub-task steps it out.
5. **Ticking:** ticking a parent ticks its sub-tasks; unticking one sub-task unticks the parent; the parent shows "n/m"; ticked text is faded with a line through it.
6. **Links:** type `see https://v2.tauri.app and www.example.com`: both are underlined; hovering thickens the underline and shows "Ctrl+click to open"; a plain click puts the caret in the link; Ctrl+click opens it in your browser.
7. **Colour:** the swatch button opens six swatches under it, the current one ringed with a check; picking one recolours the note; Escape or a click outside closes the panel; it fades in with a small rise.
8. **Saving:** type, wait one second, then stop `bun tauri dev` with Ctrl+C in its terminal; start it again and open the note: the text is there.
9. **Sync:** the storage page's row updates as you type in a note (its first line). Change a note's colour and watch the row's swatch change.
10. **⋯ → Move to Trash:** the window closes and the note appears in Trash on `/dev/storage`; Restore, then Show: the text is intact.
11. **× after typing:** type, press × straight away, Show it again: nothing lost.
12. **Undo:** Ctrl+Z inside a line undoes typing in that line.
13. **Dark mode:** the paper, the boxes, the tick and the popover all look right.

Fix any failure before committing. Write the results down for Task 8.

- [ ] **Step 5: Commit**

```bash
git add "src/routes/note/[id]/+page.svelte" src/routes/dev/storage/+page.svelte
git commit -m "The note editor in the note window: kind toggle, colours, ... menu, saving and sync"
```

---

### Task 8: Record the results

**Files:**

- Modify: `docs/superpowers/plans/2026-11-27-phase-1-roadmap.md`
- Modify: `docs/wayfinder/tickets/note-content-format.md`
- Modify: `DESIGN.md`

- [ ] **Step 1: Mark chunk 4 done**

In the roadmap's Chunks table, start row 4's "Done when" cell with `**Done.**`.

- [ ] **Step 2: Record the link decision on the content ticket**

At the end of the Resolution in `docs/wayfinder/tickets/note-content-format.md`, add:

```markdown
- **Links** (decided 2026-11-27, chunk 4): a plain click edits; **Ctrl+click opens** the URL in the default browser. Hovering a link shows "Ctrl+click to open".
```

- [ ] **Step 3: Update DESIGN.md**

- In "Header", the `note-header` line: the order is now the kind toggle on the left, then on the right the colour button, the layer pin, the `dots-horizontal` menu and hide.
- In the `note-header` component entry near the top, change `padding: 0 2px 0 8px` to `padding: 0 2px`.
- In "Body", the "Links" line: add `Ctrl+click opens a link; a plain click edits. Hovering shows the tooltip "Ctrl+click to open".`

- [ ] **Step 4: Format and commit**

```bash
bunx prettier --write DESIGN.md docs/superpowers/plans/2026-11-27-phase-1-roadmap.md docs/wayfinder/tickets/note-content-format.md
git add DESIGN.md docs
git commit -m "Chunk 4 done; record Ctrl+click links and the header order"
```
