// O-01: a note's title in its header. A double-click (or More actions) opens a
// text field; Enter or clicking away saves, Escape cancels.

import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import NoteTitle from './NoteTitle.svelte';

function setUp(props: { title: string; editing?: boolean }) {
	const onrename = vi.fn();
	const ondone = vi.fn();
	return { onrename, ondone, rendered: render(NoteTitle, { ...props, onrename, ondone }) };
}

const field = () => page.getByRole('textbox', { name: 'Title' });

describe('NoteTitle', () => {
	it('shows the title', async () => {
		setUp({ title: 'Groceries' });
		await expect.element(page.getByText('Groceries')).toBeVisible();
		await expect.element(field()).not.toBeInTheDocument();
	});

	it('shows nothing for a note without a title', async () => {
		const { rendered } = setUp({ title: '' });
		await rendered;
		expect(document.body.textContent?.trim()).toBe('');
	});

	it('opens a field on a double-click, focused, with the whole title selected', async () => {
		setUp({ title: 'Groceries' });
		await userEvent.dblClick(page.getByText('Groceries'));
		await expect.element(field()).toHaveFocus();
		const input = field().element() as HTMLInputElement;
		expect(input.value).toBe('Groceries');
		expect([input.selectionStart, input.selectionEnd]).toEqual([0, 9]);
		expect(input.maxLength).toBe(60);
	});

	it('saves the trimmed title on Enter, then is done', async () => {
		const { onrename, ondone } = setUp({ title: 'Groceries' });
		await userEvent.dblClick(page.getByText('Groceries'));
		await userEvent.fill(field(), '  Shopping ');
		await userEvent.keyboard('{Enter}');
		expect(onrename).toHaveBeenCalledExactlyOnceWith('Shopping');
		expect(ondone).toHaveBeenCalledOnce();
		await expect.element(field()).not.toBeInTheDocument();
	});

	it('saves when you click away, and leaves focus where you clicked', async () => {
		const { onrename, ondone } = setUp({ title: 'Groceries' });
		await userEvent.dblClick(page.getByText('Groceries'));
		await userEvent.fill(field(), 'Shopping');
		(field().element() as HTMLInputElement).blur();
		await expect.poll(() => onrename.mock.calls).toEqual([['Shopping']]);
		expect(ondone).not.toHaveBeenCalled();
	});

	it('cancels on Escape', async () => {
		const { onrename, ondone } = setUp({ title: 'Groceries' });
		await userEvent.dblClick(page.getByText('Groceries'));
		await userEvent.fill(field(), 'Shopping');
		await userEvent.keyboard('{Escape}');
		expect(onrename).not.toHaveBeenCalled();
		expect(ondone).toHaveBeenCalledOnce();
		await expect.element(page.getByText('Groceries')).toBeVisible();
	});

	it('removes the title when the field is cleared', async () => {
		const { onrename } = setUp({ title: 'Groceries' });
		await userEvent.dblClick(page.getByText('Groceries'));
		await userEvent.clear(field());
		await userEvent.keyboard('{Enter}');
		expect(onrename).toHaveBeenCalledExactlyOnceWith('');
	});

	it('opens an empty field when asked to, for a note without a title', async () => {
		setUp({ title: '', editing: true });
		await expect.element(field()).toHaveFocus();
		expect((field().element() as HTMLInputElement).value).toBe('');
	});
});
