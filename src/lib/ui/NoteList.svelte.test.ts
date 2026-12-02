// The Dashboard's list of notes (2B chunk 3). L-01: Up, Down, Home and End
// move between rows. L-02: in Your order, Alt+Up and Alt+Down move a note,
// and so does dragging its grip.

import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import type { Note } from '../notes';
import '../../routes/layout.css';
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

type Options = {
	reorderable?: boolean;
	inTrash?: boolean;
	rows?: Note[];
	onmove?: (id: string, to: number) => void;
};

async function setUp(props: Options = {}) {
	const calls = {
		onselect: vi.fn(),
		onshow: vi.fn(),
		onvisible: vi.fn(),
		onlayer: vi.fn(),
		ontrash: vi.fn(),
		onrestore: vi.fn(),
		ondelete: vi.fn(),
		onmove: vi.fn()
	};
	const rendered = await render(NoteList, {
		rows: [a, b, c],
		selectedId: null,
		inTrash: false,
		compact: false,
		now: 0,
		reorderable: false,
		...calls,
		...props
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

describe('NoteList: moving a row with Alt+Up and Alt+Down', () => {
	const status = () => page.getByRole('status');

	it('moves the focused row down and up in Your order', async () => {
		const { onmove } = await setUp({ reorderable: true });
		(row('Bread').element() as HTMLElement).focus();
		await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}');
		expect(onmove).toHaveBeenLastCalledWith('b', 2);
		await userEvent.keyboard('{Alt>}{ArrowUp}{/Alt}');
		expect(onmove).toHaveBeenLastCalledWith('b', 0);
	});

	it('goes no further than the first and last rows', async () => {
		const { onmove } = await setUp({ reorderable: true });
		(row('Apples').element() as HTMLElement).focus();
		await userEvent.keyboard('{Alt>}{ArrowUp}{/Alt}');
		(row('Cheese').element() as HTMLElement).focus();
		await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}');
		expect(onmove).not.toHaveBeenCalled();
	});

	it('keeps focus on the moved row, and says where it went', async () => {
		// Like the Dashboard: the new order goes in at once, before saving.
		const { rendered } = await setUp({
			reorderable: true,
			onmove: () => void rendered.rerender({ rows: [a, c, b] })
		});
		(row('Bread').element() as HTMLElement).focus();
		await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}');
		await expect.element(status()).toHaveTextContent('Moved to 3 of 3');
		await expect.element(row('Bread')).toHaveFocus();
	});

	it('says how, in another sort, and moves nothing', async () => {
		const { onmove } = await setUp();
		(row('Bread').element() as HTMLElement).focus();
		await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}');
		expect(onmove).not.toHaveBeenCalled();
		await expect.element(status()).toHaveTextContent('Sort by Your order to move notes.');
	});
});

describe('NoteList: dragging a row by its grip', () => {
	const grips = () => [...document.querySelectorAll<HTMLElement>('[data-grip]')];
	const item = (id: string) => document.querySelector<HTMLElement>(`li[data-note-id="${id}"]`)!;

	/** A pointer event on the grip (press) or the window (move, release). */
	function pointer(target: EventTarget, type: string, clientY: number) {
		target.dispatchEvent(
			new PointerEvent(type, {
				bubbles: true,
				button: 0,
				buttons: type === 'pointerup' ? 0 : 1,
				clientX: 10,
				clientY,
				pointerId: 1
			})
		);
	}

	/** Presses Apples' grip and moves the pointer down `dy` px, in steps. */
	function drag(dy: number) {
		const grip = grips()[0];
		const y = grip.getBoundingClientRect().top + 20;
		pointer(grip, 'pointerdown', y);
		for (let step = 1; step <= 4; step++) pointer(window, 'pointermove', y + (dy * step) / 4);
		return y + dy;
	}

	it('has a grip on every row in Your order, and none otherwise', async () => {
		const { rendered } = await setUp({ reorderable: true });
		expect(grips()).toHaveLength(3);
		await rendered.rerender({ reorderable: false });
		expect(grips()).toHaveLength(0);
		await rendered.rerender({ reorderable: true, inTrash: true });
		expect(grips()).toHaveLength(0);
	});

	it('moves nothing for a press that barely moves', async () => {
		const { onmove } = await setUp({ reorderable: true });
		pointer(window, 'pointerup', drag(2));
		expect(onmove).not.toHaveBeenCalled();
		expect(item('a').dataset.dragging).toBeUndefined();
	});

	it('lifts the row as it moves, and drops it in the gap', async () => {
		const { onmove } = await setUp({ reorderable: true });
		const end = drag(78);
		expect(item('a').dataset.dragging).toBe('');
		expect(item('a').style.transform).toMatch(/translateY\(/);
		pointer(window, 'pointerup', end);
		expect(onmove).toHaveBeenCalledExactlyOnceWith('a', 2);
		for (const id of ['a', 'b', 'c']) {
			expect(item(id).dataset.dragging).toBeUndefined();
			expect(item(id).style.transform).toBe('');
		}
	});

	it('puts the row back on Escape', async () => {
		const { onmove } = await setUp({ reorderable: true });
		const end = drag(78);
		await userEvent.keyboard('{Escape}');
		pointer(window, 'pointerup', end);
		expect(onmove).not.toHaveBeenCalled();
		expect(item('a').style.transform).toBe('');
		expect(item('b').style.transform).toBe('');
	});
});
