// D-20: in a Contrast theme the selected row fills with Highlight (the accent
// bar and the fill are colours the theme replaces), and the swatch keeps its
// paper colour.

import { afterEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import '../../routes/layout.css';
import type { Note } from '../notes';
import { emulate, forcedColors, system } from './media.testing';
import NoteRow from './NoteRow.svelte';

afterEach(() => emulate([]));

const note: Note = {
	id: 'n1',
	kind: 'text',
	content: 'Groceries',
	color: 'mint',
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
	position: 0,
	createdAt: 0,
	updatedAt: 0,
	editedAt: 0,
	deletedAt: null
};

const noop = () => {};
const props = (selected: boolean) => ({
	note,
	selected,
	inTrash: false,
	compact: false,
	now: 0,
	onselect: noop,
	onshow: noop,
	onvisible: noop,
	onlayer: noop,
	ontrash: noop,
	onrestore: noop,
	ondelete: noop
});

function row() {
	const button = page.getByRole('button', { name: /Groceries/ }).element() as HTMLElement;
	const li = button.closest('li') as HTMLElement;
	return {
		li,
		title: page.getByText('Groceries').element() as HTMLElement,
		swatch: button.querySelector('span') as HTMLElement
	};
}

describe('NoteRow', () => {
	it('shows a titled note by its title, not its first line', async () => {
		await render(NoteRow, { ...props(false), note: { ...note, title: 'Shopping' } });
		await expect.element(page.getByText('Shopping')).toBeInTheDocument();
		expect(page.getByText('Groceries').elements()).toHaveLength(0);
	});
});

// L-02: in Your order, a grip to drag the row by. Mouse only.
describe('NoteRow: the grip', () => {
	it('has a grip when asked, hidden from screen readers', async () => {
		const { container } = await render(NoteRow, { ...props(false), grip: true });
		const grip = container.querySelector('[data-grip]');
		expect(grip?.getAttribute('aria-hidden')).toBe('true');
		expect(grip?.getAttribute('title')).toBe('Drag to reorder');
	});

	it('has none otherwise', async () => {
		const { container } = await render(NoteRow, props(false));
		expect(container.querySelector('[data-grip]')).toBeNull();
	});
});

describe('NoteRow in a Contrast theme', () => {
	it('fills a selected row with Highlight and its text with HighlightText', async () => {
		await forcedColors();
		await render(NoteRow, props(true));
		const { li, title } = row();
		expect(getComputedStyle(li).backgroundColor).toBe(system('Highlight'));
		expect(getComputedStyle(title).color).toBe(system('HighlightText'));
	});

	it('leaves a row that is not selected alone', async () => {
		await forcedColors();
		await render(NoteRow, props(false));
		const { li, title } = row();
		expect(getComputedStyle(li).backgroundColor).not.toBe(system('Highlight'));
		expect(getComputedStyle(title).color).toBe(system('CanvasText'));
	});

	it('keeps the swatch in its paper colour', async () => {
		await forcedColors();
		await render(NoteRow, props(false));
		expect(getComputedStyle(row().swatch).forcedColorAdjust).toBe('none');
	});
});
