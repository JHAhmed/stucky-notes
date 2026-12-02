// D-30: the grip in a note's corner starts a native resize on a primary-button
// press. It's for the mouse only, like the window's own border.

import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import ResizeGrip from './ResizeGrip.svelte';

async function grip() {
	const onresize = vi.fn();
	const { container } = await render(ResizeGrip, { onresize });
	return { onresize, element: container.firstElementChild as HTMLElement };
}

const press = (element: HTMLElement, button: number) => {
	const event = new PointerEvent('pointerdown', { button, bubbles: true, cancelable: true });
	element.dispatchEvent(event);
	return event;
};

describe('ResizeGrip', () => {
	it('starts a resize on a primary-button press, instead of placing the caret', async () => {
		const { onresize, element } = await grip();
		const event = press(element, 0);
		expect(onresize).toHaveBeenCalledOnce();
		expect(event.defaultPrevented).toBe(true);
	});

	it('ignores the other buttons', async () => {
		const { onresize, element } = await grip();
		press(element, 2);
		press(element, 1);
		expect(onresize).not.toHaveBeenCalled();
	});

	it('is hidden from screen readers and is not a tab stop', async () => {
		const { element } = await grip();
		expect(element.getAttribute('aria-hidden')).toBe('true');
		expect(element.tabIndex).toBe(-1);
		expect(element.querySelector('button, a, input, [tabindex]')).toBeNull();
	});
});
