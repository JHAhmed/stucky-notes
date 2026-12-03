// D-41: the slider takes a click anywhere in a 20px band, not only on its
// 4px track.

import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import Slider from './Slider.svelte';

describe('Slider', () => {
	it('has a hit area at least 20px tall', async () => {
		await render(Slider, {
			value: 70,
			min: 30,
			max: 100,
			step: 5,
			label: 'Note opacity',
			onchange: () => {}
		});
		const input = page.getByRole('slider', { name: 'Note opacity' }).element();
		expect(input.getBoundingClientRect().height).toBeGreaterThanOrEqual(20);
	});
});
