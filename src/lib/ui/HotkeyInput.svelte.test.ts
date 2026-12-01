// N-12: while the recorder listens, the hotkey itself is switched off.
// Otherwise Windows takes the current hotkey (a new note opens) and the
// recorder never sees it.

import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import HotkeyInput from './HotkeyInput.svelte';

const invoke = vi.hoisted(() => vi.fn(() => Promise.resolve()));
vi.mock('@tauri-apps/api/core', () => ({ invoke }));

function mount() {
	invoke.mockClear();
	return render(HotkeyInput, {
		accelerator: 'Ctrl+Alt+KeyN',
		onchange: () => Promise.resolve(true)
	});
}

describe('HotkeyInput', () => {
	it('switches the hotkey off while recording, and back on after', async () => {
		await mount();
		await page.getByRole('button', { name: 'Change' }).click();
		expect(invoke).toHaveBeenCalledWith('pause_hotkey');
		await userEvent.keyboard('{Escape}');
		expect(invoke).toHaveBeenLastCalledWith('resume_hotkey');
	});

	it('can record the hotkey it already has', async () => {
		await mount();
		await page.getByRole('button', { name: 'Change' }).click();
		await userEvent.keyboard('{Control>}{Alt>}n{/Alt}{/Control}');
		await expect.element(page.getByRole('button', { name: 'Confirm' })).toBeEnabled();
	});

	it('switches the hotkey back on if the window loses focus mid-recording', async () => {
		await mount();
		await page.getByRole('button', { name: 'Change' }).click();
		window.dispatchEvent(new FocusEvent('blur'));
		expect(invoke).toHaveBeenLastCalledWith('resume_hotkey');
		await expect.element(page.getByRole('button', { name: 'Change' })).toBeVisible();
	});
});
