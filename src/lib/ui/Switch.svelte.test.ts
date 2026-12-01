// D-48 and D-49: the switch moves in DESIGN.md's 150ms, and not at all when
// Windows asks for less motion.

import { afterEach, describe, expect, it } from 'vitest';
import { cdp, page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import '../../routes/layout.css';
import Switch from './Switch.svelte';

const props = { checked: false, label: 'Start with Windows', onchange: () => {} };

async function emulate(features: { name: string; value: string }[]) {
	await cdp().send('Emulation.setEmulatedMedia', { features });
}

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
