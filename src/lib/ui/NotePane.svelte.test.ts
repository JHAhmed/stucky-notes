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
