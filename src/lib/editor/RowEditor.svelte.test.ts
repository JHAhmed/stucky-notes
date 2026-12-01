// T-02: RowEditor driven the way a person drives it, in a real Chromium
// (WebView2 is Chromium too). Keys are real key presses through Playwright,
// so the browser's own editing runs, not a stand-in for it. Each test checks
// what the editor saved and where the caret ended up.

import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import type { NoteKind } from '../notes';
import type { Snapshot } from './history';
import { NoteHistory } from './history';
import RowEditor from './RowEditor.svelte';

vi.mock('@tauri-apps/plugin-opener', () => ({ openUrl: vi.fn() }));

/** Lets the editor finish an edit: it moves the caret after Svelte updates. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

type Options = { kind?: NoteKind; history?: NoteHistory; onrestore?: (s: Snapshot) => void };

/** Mounts an editor and keeps what it last saved. */
async function mount(content: string, { kind = 'text', history, onrestore }: Options = {}) {
	const saved: string[] = [];
	await render(RowEditor, {
		kind,
		content,
		history,
		onrestore,
		onchange: (next: string) => saved.push(next)
	});
	const rows = () => [...document.querySelectorAll<HTMLElement>('[data-row-id]')];
	return {
		rows,
		/** The content as last saved, or the starting content if nothing changed. */
		content: () => saved.at(-1) ?? content,
		/** Puts the caret in row `index` at `offset`, as a click would. */
		async caretAt(index: number, offset: number) {
			const span = rows()[index];
			span.focus();
			getSelection()?.collapse(span.firstChild ?? span, offset);
			await settle();
		},
		/** Row and character of the caret. */
		caret() {
			const selection = getSelection();
			const row = rows().findIndex((span) => span.contains(selection?.anchorNode ?? null));
			return { row, offset: selection?.anchorOffset ?? -1 };
		}
	};
}

/** The clipboard's text. Windows hands it back with CRLF line endings. */
const clipboardText = async () => (await navigator.clipboard.readText()).replace(/\r\n/g, '\n');

/** Presses keys, in user-event's syntax, then lets the editor settle. */
async function press(keys: string) {
	await userEvent.keyboard(keys);
	await settle();
}

describe('RowEditor: typing and lines', () => {
	it('saves what you type', async () => {
		const editor = await mount('Milk');
		await editor.caretAt(0, 4);
		await press(' and eggs');
		expect(editor.content()).toBe('Milk and eggs');
	});

	it('splits a line on Enter', async () => {
		const editor = await mount('Milk and eggs');
		await editor.caretAt(0, 4);
		await press('{Enter}');
		expect(editor.content()).toBe('Milk\n and eggs');
		expect(editor.caret()).toEqual({ row: 1, offset: 0 });
	});

	it('opens a blank line above on Enter at the start of a ticked item', async () => {
		const editor = await mount('- [x] Milk', { kind: 'checklist' });
		await editor.caretAt(0, 0);
		await press('{Enter}');
		expect(editor.content()).toBe('- [ ] \n- [x] Milk');
		expect(editor.caret()).toEqual({ row: 1, offset: 0 });
	});

	it('outdents an empty sub-task on Enter', async () => {
		const editor = await mount('- [ ] Shop\n  - [ ] ', { kind: 'checklist' });
		await editor.caretAt(1, 0);
		await press('{Enter}');
		expect(editor.content()).toBe('- [ ] Shop\n- [ ] ');
	});

	it('removes an empty line on Backspace', async () => {
		const editor = await mount('A\n\nB');
		await editor.caretAt(1, 0);
		await press('{Backspace}');
		expect(editor.content()).toBe('A\nB');
		expect(editor.caret()).toEqual({ row: 0, offset: 1 });
	});

	it('joins a line onto the one above on Backspace at its start', async () => {
		const editor = await mount('A\nB');
		await editor.caretAt(1, 0);
		await press('{Backspace}');
		expect(editor.content()).toBe('AB');
		expect(editor.caret()).toEqual({ row: 0, offset: 1 });
	});

	it('outdents an indented line on Backspace at its start', async () => {
		const editor = await mount('A\n  B');
		await editor.caretAt(1, 0);
		await press('{Backspace}');
		expect(editor.content()).toBe('A\nB');
	});

	it('joins the next line on Delete at the end', async () => {
		const editor = await mount('A\nB');
		await editor.caretAt(0, 1);
		await press('{Delete}');
		expect(editor.content()).toBe('AB');
		expect(editor.caret()).toEqual({ row: 0, offset: 1 });
	});

	it('indents on Tab and outdents on Shift+Tab', async () => {
		const editor = await mount('A\nB');
		await editor.caretAt(1, 0);
		await press('{Tab}');
		expect(editor.content()).toBe('A\n  B');
		await press('{Shift>}{Tab}{/Shift}');
		expect(editor.content()).toBe('A\nB');
	});

	it('moves a line with Alt+Up and Alt+Down', async () => {
		const editor = await mount('A\nB\nC');
		await editor.caretAt(2, 1);
		await press('{Alt>}{ArrowUp}{/Alt}');
		expect(editor.content()).toBe('A\nC\nB');
		expect(editor.caret()).toEqual({ row: 1, offset: 1 });
		await press('{Alt>}{ArrowDown}{/Alt}');
		expect(editor.content()).toBe('A\nB\nC');
	});

	it('ticks an item on Ctrl+Enter', async () => {
		const editor = await mount('- [ ] Milk', { kind: 'checklist' });
		await editor.caretAt(0, 2);
		await press('{Control>}{Enter}{/Control}');
		expect(editor.content()).toBe('- [x] Milk');
	});
});

describe('RowEditor: clipboard', () => {
	it('cuts the whole line on Ctrl+X with nothing selected', async () => {
		const editor = await mount('A\nB\nC');
		await editor.caretAt(1, 0);
		await press('{Control>}x{/Control}');
		await vi.waitFor(() => expect(editor.content()).toBe('A\nC'));
		expect(await clipboardText()).toBe('B\n');
	});

	it('copies the whole line on Ctrl+C with nothing selected', async () => {
		const editor = await mount('A\nB');
		await editor.caretAt(1, 0);
		await press('{Control>}c{/Control}');
		await vi.waitFor(async () => expect(await clipboardText()).toBe('B\n'));
		expect(editor.content()).toBe('A\nB');
	});

	it('pastes one line into the line', async () => {
		const editor = await mount('AB');
		await navigator.clipboard.writeText('xyz');
		await editor.caretAt(0, 1);
		await userEvent.paste();
		await settle();
		expect(editor.content()).toBe('AxyzB');
		expect(editor.caret()).toEqual({ row: 0, offset: 4 });
	});

	it('pastes several lines as rows', async () => {
		const editor = await mount('AB');
		await navigator.clipboard.writeText('x\ny');
		await editor.caretAt(0, 1);
		await userEvent.paste();
		await settle();
		expect(editor.content()).toBe('Ax\nyB');
		expect(editor.caret()).toEqual({ row: 1, offset: 1 });
	});
});

// C-28: a screen reader says "Task" or "Line", not just "edit text".
describe('RowEditor: names for screen readers', () => {
	it('names text lines', async () => {
		await mount('One\nTwo');
		expect(document.querySelectorAll('[role="textbox"][aria-label="Line"]')).toHaveLength(2);
	});

	it('names checklist items', async () => {
		await mount('- [ ] Milk', { kind: 'checklist' });
		expect(document.querySelectorAll('[role="textbox"][aria-label="Task"]')).toHaveLength(1);
	});
});

// C-19: what you see before a reload is what you get after it.
describe('RowEditor: two leading spaces in a text note', () => {
	it('indent the line as you type them', async () => {
		const editor = await mount('Intro\ncode()');
		await editor.caretAt(1, 0);
		await press('  ');
		expect(editor.rows()[1].textContent).toBe('code()');
		expect(editor.content()).toBe('Intro\n  code()');
		expect(editor.caret()).toEqual({ row: 1, offset: 0 });
	});

	it('indent a pasted line', async () => {
		const editor = await mount('');
		await navigator.clipboard.writeText('  pasted');
		await editor.caretAt(0, 0);
		await userEvent.paste();
		await settle();
		expect(editor.rows()[0].textContent).toBe('pasted');
		expect(editor.content()).toBe('  pasted');
	});
});

// C-20: a list copied from a Markdown file, or from another note.
describe('RowEditor: pasting a checklist', () => {
	it('makes items from pasted checklist markup', async () => {
		const editor = await mount('- [ ] ', { kind: 'checklist' });
		await navigator.clipboard.writeText('- [ ] Milk\n- [x] Eggs\n  - [ ] Free range');
		await editor.caretAt(0, 0);
		await userEvent.paste();
		await settle();
		expect(editor.content()).toBe('- [ ] Milk\n- [x] Eggs\n  - [ ] Free range');
		expect(editor.caret()).toEqual({ row: 2, offset: 'Free range'.length });
	});
});

/** A 1×1 PNG, for pasting something that isn't text. */
async function png(): Promise<Blob> {
	const canvas = document.createElement('canvas');
	canvas.width = canvas.height = 1;
	return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob!), 'image/png'));
}

// C-21: what the browser would otherwise insert by itself.
describe('RowEditor: drops and other pastes', () => {
	it('splits dropped lines into rows', async () => {
		const editor = await mount('A\nB');
		// Something to drag that carries two lines, like text from another app.
		const source = document.createElement('div');
		source.draggable = true;
		source.textContent = 'drag me';
		source.addEventListener('dragstart', (event) =>
			event.dataTransfer?.setData('text/plain', 'x\ny')
		);
		document.body.append(source);

		await userEvent.dragAndDrop(source, editor.rows()[1]);
		await settle();
		source.remove();

		// It lands before or after the B, wherever the pointer is.
		expect(editor.rows()).toHaveLength(3);
		expect(editor.content()).toMatch(/^A\n(Bx\ny|x\nyB)$/);
	});

	it('moves text dragged from one row to another', async () => {
		const editor = await mount('Milk\nEggs');
		// Select all of "Milk", then drag the selection onto the second row.
		await editor.caretAt(0, 0);
		getSelection()?.extend(editor.rows()[0].firstChild!, 4);
		await userEvent.dragAndDrop(editor.rows()[0], editor.rows()[1]);
		await settle();
		expect(editor.rows()).toHaveLength(2);
		expect(editor.content()).toMatch(/^\n(MilkEggs|EgMilkgs|EggsMilk|EMilkggs|EggMilks)$/);
	});

	it('leaves the selection alone when the clipboard has no text', async () => {
		const editor = await mount('ABC');
		await navigator.clipboard.write([new ClipboardItem({ 'image/png': await png() })]);
		await editor.caretAt(0, 1);
		getSelection()?.extend(editor.rows()[0].firstChild!, 2);
		await userEvent.paste();
		await settle();
		expect(editor.content()).toBe('ABC');
		expect(editor.rows()[0].textContent).toBe('ABC');
	});
});

describe('RowEditor: undo', () => {
	it('undoes typing with Ctrl+Z, and redoes it with Ctrl+Y', async () => {
		const history = new NoteHistory();
		const restored: Snapshot[] = [];
		const editor = await mount('Milk', { history, onrestore: (s) => restored.push(s) });
		await editor.caretAt(0, 4);
		await press('s');
		expect(editor.content()).toBe('Milks');

		await press('{Control>}z{/Control}');
		expect(restored.at(-1)).toMatchObject({ content: 'Milk', caret: { index: 0, offset: 4 } });

		// The note page reloads the editor with the step; then Ctrl+Y redoes.
		const reloaded = await mount('Milk', { history, onrestore: (s) => restored.push(s) });
		await reloaded.caretAt(0, 4);
		await press('{Control>}y{/Control}');
		expect(restored.at(-1)).toMatchObject({ content: 'Milks' });
	});
});
