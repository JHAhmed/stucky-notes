// D-47: the note header's ring is drawn inside the button, so the paper's
// edge (overflow hidden, 2px of header padding) can't cut it off.

import { createRawSnippet } from 'svelte';
import { expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import '../../routes/layout.css';
import NoteHeaderButton from './NoteHeaderButton.svelte';

it('draws its keyboard focus ring inside itself', async () => {
	await render(NoteHeaderButton, {
		label: 'Hide note',
		children: createRawSnippet(() => ({ render: () => '<span></span>' }))
	});
	await userEvent.tab();
	const button = page.getByRole('button', { name: 'Hide note' }).element();
	expect(document.activeElement).toBe(button);
	const style = getComputedStyle(button);
	expect(style.outlineStyle).toBe('solid');
	expect(style.outlineOffset).toBe('-2px');
});
