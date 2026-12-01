// D-48 and D-49: the switch moves in DESIGN.md's 150ms, and not at all when
// Windows asks for less motion.

import { afterEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import '../../routes/layout.css';
import { emulate, forcedColors, system } from './media.testing';
import Switch from './Switch.svelte';

const props = { checked: false, label: 'Start with Windows', onchange: () => {} };

function parts() {
	const track = page.getByRole('switch', { name: 'Start with Windows' }).element() as HTMLElement;
	return { track, thumb: track.querySelector('span') as HTMLElement };
}

afterEach(() => emulate([]));

describe('Switch motion', () => {
	it('slides in 150ms', async () => {
		await render(Switch, props);
		const { track, thumb } = parts();
		expect(getComputedStyle(thumb).transitionDuration).toBe('0.15s');
		expect(getComputedStyle(track).transitionDuration).toBe('0.15s');
	});

	// DESIGN.md: reduced motion keeps colour changes and drops movement.
	it('keeps the colour fade but not the slide with reduced motion', async () => {
		await emulate([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
		await render(Switch, props);
		const { track, thumb } = parts();
		expect(getComputedStyle(thumb).transitionProperty).toBe('none');
		expect(getComputedStyle(track).transitionProperty).toContain('background-color');
	});
});

// D-20: Contrast themes drop the gradient and the shadows, so the switch draws
// its own edge and fill in system colours.
describe('Switch in a Contrast theme', () => {
	it('has a CanvasText edge, and a thumb that keeps its colour', async () => {
		await forcedColors();
		await render(Switch, props);
		const { track, thumb } = parts();
		expect(getComputedStyle(track).borderTopColor).toBe(system('CanvasText'));
		expect(getComputedStyle(thumb).forcedColorAdjust).toBe('none');
		expect(getComputedStyle(thumb).backgroundColor).toBe(system('ButtonText'));
	});

	it('fills with Highlight when on', async () => {
		await forcedColors();
		await render(Switch, { ...props, checked: true });
		const { track, thumb } = parts();
		expect(getComputedStyle(track).backgroundColor).toBe(system('Highlight'));
		expect(getComputedStyle(thumb).backgroundColor).toBe(system('HighlightText'));
	});
});
