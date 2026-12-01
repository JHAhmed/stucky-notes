// D-46 and D-39: the search field's own clear button, and an Escape that
// clears the search before it does anything else.

import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import SearchInput from './SearchInput.svelte';

// What the Dashboard's window handler would see.
function windowEscapes() {
	const seen = vi.fn();
	const listener = (event: KeyboardEvent) => {
		if (event.key === 'Escape') seen();
	};
	window.addEventListener('keydown', listener);
	return { seen, stop: () => window.removeEventListener('keydown', listener) };
}

describe('SearchInput', () => {
	it('clears the search on the first Escape, and keeps it from the window', async () => {
		await render(SearchInput, { value: 'milk' });
		const field = page.getByRole('searchbox', { name: 'Search notes' });
		const escapes = windowEscapes();
		await userEvent.click(field);
		await userEvent.keyboard('{Escape}');
		await expect.element(field).toHaveValue('');
		expect(escapes.seen).not.toHaveBeenCalled();
		escapes.stop();
	});

	it('lets Escape through once the field is empty', async () => {
		await render(SearchInput, { value: '' });
		const escapes = windowEscapes();
		await userEvent.click(page.getByRole('searchbox', { name: 'Search notes' }));
		await userEvent.keyboard('{Escape}');
		expect(escapes.seen).toHaveBeenCalledOnce();
		escapes.stop();
	});

	it('shows Clear search only while there is text', async () => {
		await render(SearchInput, { value: '' });
		await expect
			.element(page.getByRole('button', { name: 'Clear search' }))
			.not.toBeInTheDocument();
		await userEvent.type(page.getByRole('searchbox', { name: 'Search notes' }), 'eggs');
		await expect.element(page.getByRole('button', { name: 'Clear search' })).toBeVisible();
	});

	it('clears with the button and leaves focus in the field', async () => {
		await render(SearchInput, { value: 'eggs' });
		const field = page.getByRole('searchbox', { name: 'Search notes' });
		await userEvent.click(page.getByRole('button', { name: 'Clear search' }));
		await expect.element(field).toHaveValue('');
		await expect.element(field).toHaveFocus();
	});
});
