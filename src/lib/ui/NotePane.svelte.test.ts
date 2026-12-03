// D-42: a note opened from the Trash says why it can't be edited, when it
// was deleted, and offers Restore.

import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import type { Note } from '../notes';
import NotePane from './NotePane.svelte';

const deletedAt = new Date(2026, 10, 29, 7, 29).getTime();

const note: Note = {
	id: 'n1',
	kind: 'text',
	content: 'Buy milk',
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
	position: 0,
	createdAt: deletedAt - 1000,
	updatedAt: deletedAt,
	editedAt: deletedAt - 1000,
	deletedAt
};

function props(readonly: boolean, onuntrash = vi.fn()) {
	return {
		note: readonly ? note : { ...note, deletedAt: null },
		revision: 0,
		readonly,
		oncontent: vi.fn(),
		onrestore: vi.fn(),
		ontogglekind: vi.fn(),
		onpickcolor: vi.fn(),
		onhidecompleted: vi.fn(),
		onfront: vi.fn(),
		onclose: vi.fn(),
		onrename: vi.fn(),
		onhideuntil: vi.fn(),
		onuntrash
	};
}

describe('NotePane from the Trash', () => {
	it('says it is in the Trash, when it was deleted, and offers Restore', async () => {
		const onuntrash = vi.fn();
		await render(NotePane, props(true, onuntrash));
		await expect.element(page.getByText('In the Trash. Restore it to edit.')).toBeVisible();
		const deleted = new Date(deletedAt).toLocaleString(undefined, {
			dateStyle: 'medium',
			timeStyle: 'short'
		});
		await expect.element(page.getByText(`Deleted ${deleted}`)).toBeVisible();
		await userEvent.click(page.getByRole('button', { name: 'Restore' }));
		expect(onuntrash).toHaveBeenCalledOnce();
	});

	it('says none of it for a note you can edit', async () => {
		await render(NotePane, props(false));
		await expect
			.element(page.getByText('In the Trash. Restore it to edit.'))
			.not.toBeInTheDocument();
		await expect.element(page.getByRole('button', { name: 'Restore' })).not.toBeInTheDocument();
	});
});

// O-01: the pane shows a note's title and renames it, as the note does.
describe('NotePane title', () => {
	const field = () => page.getByRole('textbox', { name: 'Title' });

	it('shows the title and renames it with a double-click', async () => {
		const pane = { ...props(false), note: { ...note, deletedAt: null, title: 'Groceries' } };
		await render(NotePane, pane);
		await userEvent.dblClick(page.getByText('Groceries'));
		await userEvent.fill(field(), 'Shopping');
		await userEvent.keyboard('{Enter}');
		expect(pane.onrename).toHaveBeenCalledExactlyOnceWith('Shopping');
	});

	it('adds a title with a double-click on the header', async () => {
		await render(NotePane, props(false));
		await userEvent.dblClick(
			page.getByRole('complementary', { name: 'Note' }).element().querySelector('header')!
		);
		await expect.element(field()).toHaveFocus();
	});

	it('offers Add title in More actions, for a text note too', async () => {
		await render(NotePane, props(false));
		await userEvent.click(page.getByRole('button', { name: 'More actions' }));
		await userEvent.click(page.getByRole('button', { name: 'Add title' }));
		await expect.element(field()).toHaveFocus();
	});

	// A-08: it undid the note's text.
	it('leaves the note’s text alone on Ctrl+Z', async () => {
		const pane = { ...props(false), note: { ...note, deletedAt: null, title: 'Groceries' } };
		await render(NotePane, pane);
		const row = document.querySelector<HTMLElement>('[data-row-id]')!;
		await userEvent.click(row);
		await userEvent.keyboard('{End} and eggs');
		await userEvent.dblClick(page.getByText('Groceries'));
		await userEvent.keyboard('{Control>}z{/Control}{Control>}z{/Control}');
		expect(row.textContent).toBe('Buy milk and eggs');
		expect(pane.onrestore).not.toHaveBeenCalled();
	});

	it('shows the title of a note in the Trash, but won’t rename it', async () => {
		await render(NotePane, { ...props(true), note: { ...note, title: 'Groceries' } });
		await userEvent.dblClick(page.getByText('Groceries'));
		await expect.element(field()).not.toBeInTheDocument();
	});
});

// R-09: the pane's More actions hides the note until a time, as the note's does.
describe('NotePane Hide until…', () => {
	it('offers the times and passes the one picked', async () => {
		const pane = props(false);
		await render(NotePane, pane);
		await userEvent.click(page.getByRole('button', { name: 'More actions' }));
		await userEvent.click(page.getByRole('button', { name: 'Hide until…' }));
		const before = Date.now();
		await userEvent.click(page.getByRole('button', { name: /^In 1 hour/ }));
		expect(pane.onhideuntil).toHaveBeenCalledOnce();
		const [at] = pane.onhideuntil.mock.calls[0] as [number];
		expect(at - before).toBeGreaterThan(3_590_000);
		expect(at - before).toBeLessThanOrEqual(3_600_000);
	});
});
