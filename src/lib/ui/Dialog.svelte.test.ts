// C-28: the confirm dialog is announced with its title and its question.

import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import '../../routes/layout.css';
import Dialog from './Dialog.svelte';

const props = {
	open: true,
	title: 'Empty the Trash?',
	body: '3 notes will be deleted for good.',
	confirm: 'Empty Trash',
	onconfirm: () => {},
	oncancel: () => {}
};

describe('Dialog', () => {
	it('is named by its title and described by its body', async () => {
		await render(Dialog, props);
		const dialog = page.getByRole('dialog', { name: 'Empty the Trash?' });
		await expect.element(dialog).toBeVisible();
		await expect.element(dialog).toHaveAccessibleDescription('3 notes will be deleted for good.');
	});

	it('gives two dialogs different ids', async () => {
		await render(Dialog, props);
		await render(Dialog, { ...props, title: 'Restore?' });
		const ids = [...document.querySelectorAll('dialog')].map((d) =>
			d.getAttribute('aria-labelledby')
		);
		expect(ids).toHaveLength(2);
		expect(new Set(ids).size).toBe(2);
	});

	// D-49: DESIGN.md's dialog padding is 24px.
	it('has 24px of padding', async () => {
		await render(Dialog, props);
		const dialog = page.getByRole('dialog', { name: 'Empty the Trash?' }).element();
		expect(getComputedStyle(dialog).padding).toBe('24px');
	});
});
