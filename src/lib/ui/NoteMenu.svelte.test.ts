// D-34 and the owner's call: the note header's menu is "More actions", and
// it holds the colour swatches the header's own colour button used to.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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

// R-09: "Hide until…", a page of its own inside the menu.
describe('NoteMenu: Hide until…', () => {
	// Wednesday 2 Dec 2026, 2:30 pm. Only Date is faked, so the browser's own
	// timers (and Playwright's clicks) run as usual.
	const now = new Date(2026, 11, 2, 14, 30);
	const local = (day: number, hours: number) => new Date(2026, 11, day, hours).getTime();
	const button = (name: string | RegExp) => page.getByRole('button', { name });

	// The menu hangs left from the button's right edge. As in a note, put the
	// button on the right, so the wider page of times stays on screen.
	beforeEach(() => {
		document.body.style.cssText = 'display: flex; justify-content: flex-end';
	});
	afterEach(() => {
		vi.useRealTimers();
		document.body.style.cssText = '';
	});

	async function openPage() {
		vi.useFakeTimers({ toFake: ['Date'], now });
		const onhideuntil = vi.fn();
		await render(NoteMenu, { onduplicate: vi.fn(), onhideuntil, ontrash: vi.fn() });
		await userEvent.click(button('More actions'));
		await userEvent.click(button('Hide until…'));
		return onhideuntil;
	}

	it('sits after Duplicate, only when asked', async () => {
		await render(NoteMenu, { onduplicate: vi.fn(), onhideuntil: vi.fn(), ontrash: vi.fn() });
		await userEvent.click(button('More actions'));
		const labels = [...document.querySelectorAll('#note-menu button')].map((b) =>
			b.textContent?.trim()
		);
		expect(labels).toEqual(['Duplicate', 'Hide until…', 'Move to Trash']);
	});

	it('has none without onhideuntil', async () => {
		await render(NoteMenu, { ontrash: vi.fn() });
		await userEvent.click(button('More actions'));
		await expect.element(button('Move to Trash')).toBeVisible();
		await expect.element(button('Hide until…')).not.toBeInTheDocument();
	});

	it('opens a page of times in place of the actions', async () => {
		await openPage();
		await expect.element(button('Back')).toBeVisible();
		for (const name of ['In 1 hour', 'This evening', 'Tomorrow morning', 'Next week']) {
			await expect.element(button(new RegExp(`^${name}`))).toBeVisible();
		}
		await expect.element(button('Pick a date and time…')).toBeVisible();
		await expect.element(button('Duplicate')).not.toBeInTheDocument();
	});

	it('hides until the time picked, and closes', async () => {
		const onhideuntil = await openPage();
		await userEvent.click(button(/^Tomorrow morning/));
		expect(onhideuntil).toHaveBeenCalledExactlyOnceWith(local(3, 9));
		await expect.poll(menuOpen).toBe(false);
	});

	it('takes a date and time of your own, never one already past', async () => {
		const onhideuntil = await openPage();
		await userEvent.click(button('Pick a date and time…'));
		const field = page.getByLabelText('Date and time');
		await expect.element(field).toHaveValue('2026-12-03T09:00');
		await userEvent.fill(field, '2026-12-01T09:00');
		await expect.element(button('Hide')).toBeDisabled();
		await userEvent.fill(field, '2026-12-05T15:00');
		await userEvent.click(button('Hide'));
		expect(onhideuntil).toHaveBeenCalledExactlyOnceWith(new Date(2026, 11, 5, 15).getTime());
	});

	it('goes back to the actions, and opens on them again', async () => {
		await openPage();
		await userEvent.click(button('Back'));
		await expect.element(button('Duplicate')).toBeVisible();
		await userEvent.click(button('Hide until…'));
		await userEvent.keyboard('{Escape}');
		await expect.poll(menuOpen).toBe(false);
		await userEvent.click(button('More actions'));
		await expect.element(button('Duplicate')).toBeVisible();
	});
});
