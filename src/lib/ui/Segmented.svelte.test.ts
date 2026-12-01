// D-33 (and C-28's third part): a radio group is one tab stop, and the
// arrow keys move and select, as screen reader users expect.

import { describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import Segmented from './Segmented.svelte';

const options = [
	{ value: 'system', label: 'System' },
	{ value: 'light', label: 'Light' },
	{ value: 'dark', label: 'Dark' }
];

const radio = (name: string) => page.getByRole('radio', { name });

async function renderTheme(value = 'light') {
	await render(Segmented, { label: 'Theme', options, value });
}

describe('Segmented', () => {
	it('is one tab stop, on the checked option', async () => {
		await renderTheme('light');
		const stops = [...document.querySelectorAll('[role="radio"]')].map((el) =>
			el.getAttribute('tabindex')
		);
		expect(stops).toEqual(['-1', '0', '-1']);
	});

	it('moves and selects with Right and Left, wrapping at the ends', async () => {
		await renderTheme('light');
		await userEvent.click(radio('Light'));
		await userEvent.keyboard('{ArrowRight}');
		await expect.element(radio('Dark')).toHaveAttribute('aria-checked', 'true');
		await expect.element(radio('Dark')).toHaveFocus();
		await userEvent.keyboard('{ArrowRight}');
		await expect.element(radio('System')).toHaveAttribute('aria-checked', 'true');
		await userEvent.keyboard('{ArrowLeft}');
		await expect.element(radio('Dark')).toHaveAttribute('aria-checked', 'true');
	});

	it('takes Up and Down too', async () => {
		await renderTheme('light');
		await userEvent.click(radio('Light'));
		await userEvent.keyboard('{ArrowDown}');
		await expect.element(radio('Dark')).toHaveAttribute('aria-checked', 'true');
		await userEvent.keyboard('{ArrowUp}');
		await expect.element(radio('Light')).toHaveAttribute('aria-checked', 'true');
	});

	it('jumps to the ends with Home and End', async () => {
		await renderTheme('light');
		await userEvent.click(radio('Light'));
		await userEvent.keyboard('{End}');
		await expect.element(radio('Dark')).toHaveAttribute('aria-checked', 'true');
		await userEvent.keyboard('{Home}');
		await expect.element(radio('System')).toHaveAttribute('aria-checked', 'true');
		await expect.element(radio('System')).toHaveFocus();
	});

	it('swaps Left and Right when the text runs right to left', async () => {
		document.documentElement.dir = 'rtl';
		try {
			await renderTheme('light');
			await userEvent.click(radio('Light'));
			await userEvent.keyboard('{ArrowRight}');
			await expect.element(radio('System')).toHaveAttribute('aria-checked', 'true');
		} finally {
			document.documentElement.dir = '';
		}
	});
});
