// For Chromium component tests: emulate a media feature, and read the browser's
// value for a system colour. Chromium's forced-colors emulation forces colours
// like a Contrast theme but keeps its own palette, so tests compare against it
// rather than a fixed RGB.

import { cdp } from 'vitest/browser';

export async function emulate(features: { name: string; value: string }[]) {
	await cdp().send('Emulation.setEmulatedMedia', { features });
}

export const forcedColors = () => emulate([{ name: 'forced-colors', value: 'active' }]);

export function system(color: string) {
	const probe = document.createElement('span');
	probe.style.color = color;
	document.body.append(probe);
	const value = getComputedStyle(probe).color;
	probe.remove();
	return value;
}
