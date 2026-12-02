// D-49: key caps use ink-muted, as DESIGN.md says (ink-subtle was too faint).

import { expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import '../../routes/layout.css';
import Kbd from './Kbd.svelte';

it('draws its keys in ink-muted', async () => {
	await render(Kbd, { keys: ['Ctrl', 'N'] });
	const probe = document.createElement('span');
	probe.style.color = 'var(--ink-muted)';
	document.body.append(probe);
	const expected = getComputedStyle(probe).color;
	for (const key of document.querySelectorAll('kbd')) {
		expect(getComputedStyle(key).color).toBe(expected);
	}
	probe.remove();
});
