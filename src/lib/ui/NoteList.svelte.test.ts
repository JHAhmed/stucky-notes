// The Dashboard's list of notes (2B chunk 3). L-01: Up, Down, Home and End
// move between rows. L-02: in Your order, Alt+Up and Alt+Down move a note,
// and so does dragging its grip.

import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import type { Note } from '../notes';
import NoteList from './NoteList.svelte';

function note(id: string, content: string, position: number): Note {
	return {
		id,
		kind: 'text',
		content,
		color: 'yellow',
		layer: 'desktop',
		visible: true,
		x: null,
		y: null,
		width: null,
		height: null,
		scale: null,
		homeX: null,
		homeY: null,
		homeMonitor: null,
		hideCompleted: false,
		title: '',
		wakeAt: null,
		position,
		createdAt: 0,
		updatedAt: 0,
		editedAt: 0,
		deletedAt: null
	};
}

const a = note('a', 'Apples', 0);
const b = note('b', 'Bread', 1);
const c = note('c', 'Cheese', 2);

async function setUp(props: { inTrash?: boolean; rows?: Note[] } = {}) {
	const calls = {
		onselect: vi.fn(),
		onshow: vi.fn(),
		onvisible: vi.fn(),
		onlayer: vi.fn(),
		ontrash: vi.fn(),
		onrestore: vi.fn(),
		ondelete: vi.fn()
	};
	const rendered = await render(NoteList, {
		rows: [a, b, c],
		selectedId: null,
		inTrash: false,
		compact: false,
		now: 0,
		...props,
		...calls
	});
	return { ...calls, rendered };
}

/** A row's main button: its name starts with the note's name. */
const row = (name: string) => page.getByRole('button', { name: new RegExp(`^${name}`) });

describe('NoteList: keys', () => {
	it('is a list with an item per note', async () => {
		await setUp();
		await expect.element(page.getByRole('list')).toBeInTheDocument();
		expect(page.getByRole('listitem').elements()).toHaveLength(3);
	});

	it('moves between rows with Up and Down', async () => {
		await setUp();
		(row('Bread').element() as HTMLElement).focus();
		await userEvent.keyboard('{ArrowDown}');
		await expect.element(row('Cheese')).toHaveFocus();
		await userEvent.keyboard('{ArrowUp}{ArrowUp}');
		await expect.element(row('Apples')).toHaveFocus();
		await userEvent.keyboard('{ArrowUp}');
		await expect.element(row('Apples')).toHaveFocus();
	});

	it('goes to the last row with End and the first with Home', async () => {
		await setUp();
		(row('Apples').element() as HTMLElement).focus();
		await userEvent.keyboard('{End}');
		await expect.element(row('Cheese')).toHaveFocus();
		await userEvent.keyboard('{Home}');
		await expect.element(row('Apples')).toHaveFocus();
	});

	it('leaves the arrow keys alone on a row’s other buttons', async () => {
		await setUp();
		const hide = page.getByRole('button', { name: 'Hide' }).first();
		(hide.element() as HTMLElement).focus();
		await userEvent.keyboard('{ArrowDown}');
		await expect.element(hide).toHaveFocus();
	});

	it('selects a row on a click, and shows its note on a double-click', async () => {
		const { onselect, onshow } = await setUp();
		await userEvent.click(row('Bread'));
		expect(onselect).toHaveBeenCalledExactlyOnceWith(b);
		await userEvent.dblClick(row('Cheese'));
		expect(onshow).toHaveBeenCalledExactlyOnceWith(c);
	});
});
