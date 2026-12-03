// D-20: in a Contrast theme the swatches keep their paper colours, and the
// current one is marked with an outline, since its ring is a shadow and
// Contrast themes drop shadows.

import { afterEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import '../../routes/layout.css';
import { emulate, forcedColors, system } from './media.testing';
import Swatches from './Swatches.svelte';

afterEach(() => emulate([]));

const swatch = (name: string) => page.getByRole('button', { name }).element() as HTMLElement;

describe('Swatches in a Contrast theme', () => {
	it('keep their paper colours', async () => {
		await forcedColors();
		await render(Swatches, { value: 'yellow', onpick: () => {} });
		for (const name of ['Yellow', 'Mint', 'Sky', 'Pink', 'Lilac', 'Peach']) {
			expect(getComputedStyle(swatch(name)).forcedColorAdjust).toBe('none');
		}
	});

	it('outline the current colour in CanvasText', async () => {
		await forcedColors();
		await render(Swatches, { value: 'mint', onpick: () => {} });
		const current = getComputedStyle(swatch('Mint'));
		expect(current.outlineStyle).toBe('solid');
		expect(current.outlineWidth).toBe('2px');
		expect(current.outlineColor).toBe(system('CanvasText'));
		expect(getComputedStyle(swatch('Sky')).outlineStyle).toBe('none');
	});

	// forced-color-adjust: none leaves the ring unforced too, so it's set to a
	// system colour rather than staying marigold.
	it('ring a focused swatch in Highlight', async () => {
		await forcedColors();
		await render(Swatches, { value: 'mint', onpick: () => {} });
		await userEvent.tab();
		const focused = getComputedStyle(swatch('Yellow'));
		expect(focused.outlineStyle).toBe('solid');
		expect(focused.outlineColor).toBe(system('Highlight'));
	});
});
