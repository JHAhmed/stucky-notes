// D-34 and the owner's call: the note header's menu is "More actions", and
// it holds the colour swatches the header's own colour button used to.

import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import NoteMenu from './NoteMenu.svelte';

// A closed popover leaves the accessibility tree, so ask the panel itself.
const menuOpen = () => document.getElementById('note-menu')?.matches(':popover-open') ?? false;

describe('NoteMenu', () => {
	it('is called More actions', async () => {
		await render(NoteMenu, { ontrash: vi.fn() });
		await expect.element(page.getByRole('button', { name: 'More actions' })).toBeVisible();
	});

	it('opens with the swatches, the current one pressed, and picking one closes it', async () => {
		const onpick = vi.fn();
		await render(NoteMenu, { color: { value: 'yellow', onpick }, ontrash: vi.fn() });
		await userEvent.click(page.getByRole('button', { name: 'More actions' }));
		await expect
			.element(page.getByRole('button', { name: 'Yellow' }))
			.toHaveAttribute('aria-pressed', 'true');
		await userEvent.click(page.getByRole('button', { name: 'Mint' }));
		expect(onpick).toHaveBeenCalledExactlyOnceWith('mint');
		await expect.poll(menuOpen).toBe(false);
	});

	it('picking the current colour closes the menu without a change', async () => {
		const onpick = vi.fn();
		await render(NoteMenu, { color: { value: 'yellow', onpick }, ontrash: vi.fn() });
		await userEvent.click(page.getByRole('button', { name: 'More actions' }));
		await userEvent.click(page.getByRole('button', { name: 'Yellow' }));
		expect(onpick).not.toHaveBeenCalled();
		await expect.poll(menuOpen).toBe(false);
	});

	it('offers to add a title to a note without one, and to rename one that has it', async () => {
		const onedit = vi.fn();
		const { rerender } = await render(NoteMenu, { title: { has: false, onedit } });
		await userEvent.click(page.getByRole('button', { name: 'More actions' }));
		await userEvent.click(page.getByRole('button', { name: 'Add title' }));
		expect(onedit).toHaveBeenCalledOnce();
		await expect.poll(menuOpen).toBe(false);
		await rerender({ title: { has: true, onedit } });
		await userEvent.click(page.getByRole('button', { name: 'More actions' }));
		await expect.element(page.getByRole('button', { name: 'Rename' })).toBeVisible();
	});

	it('has no title item unless asked', async () => {
		await render(NoteMenu, { ontrash: vi.fn() });
		await userEvent.click(page.getByRole('button', { name: 'More actions' }));
		await expect.element(page.getByRole('button', { name: 'Move to Trash' })).toBeVisible();
		await expect.element(page.getByRole('button', { name: 'Add title' })).not.toBeInTheDocument();
	});

	// A note can be shorter than its menu: the menu stops at the window's
	// bottom and scrolls, rather than being cut off.
	it('fits a short window, and scrolls', async () => {
		await page.viewport(300, 160);
		try {
			await render(NoteMenu, {
				color: { value: 'yellow', onpick: vi.fn() },
				title: { has: false, onedit: vi.fn() },
				onduplicate: vi.fn(),
				ondashboard: vi.fn(),
				ontrash: vi.fn()
			});
			await userEvent.click(page.getByRole('button', { name: 'More actions' }));
			const panel = document.getElementById('note-menu')!;
			await expect.poll(() => panel.getBoundingClientRect().bottom).toBeLessThanOrEqual(160 - 8);
			expect(panel.scrollHeight).toBeGreaterThan(panel.clientHeight);
			// The app's scrollbar, and room for it: no sideways scroll.
			expect(panel.classList).toContain('scrollbar-app');
			expect(panel.scrollWidth).toBe(panel.clientWidth);
			const button = page.getByRole('button', { name: 'More actions' }).element();
			expect(panel.getBoundingClientRect().top).toBeCloseTo(
				button.getBoundingClientRect().bottom + 4,
				0
			);
		} finally {
			await page.viewport(414, 896);
		}
	});

	it('sits under its button, no taller than it needs, where there’s room', async () => {
		await render(NoteMenu, { ontrash: vi.fn() });
		await userEvent.click(page.getByRole('button', { name: 'More actions' }));
		const panel = document.getElementById('note-menu')!;
		const button = page.getByRole('button', { name: 'More actions' }).element();
		await expect
			.poll(() => panel.getBoundingClientRect().top)
			.toBeCloseTo(button.getBoundingClientRect().bottom + 4, 0);
		expect(panel.scrollHeight).toBe(panel.clientHeight);
	});

	it('has no swatches without a colour', async () => {
		await render(NoteMenu, { ontrash: vi.fn() });
		await userEvent.click(page.getByRole('button', { name: 'More actions' }));
		await expect.element(page.getByRole('button', { name: 'Move to Trash' })).toBeVisible();
		await expect.element(page.getByRole('button', { name: 'Yellow' })).not.toBeInTheDocument();
	});
});
