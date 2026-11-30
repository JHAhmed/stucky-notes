import { describe, expect, it } from 'vitest';
import { isBrowserKey } from './browser-keys';

const press = (code: string, mods: { ctrl?: boolean; alt?: boolean } = {}) =>
	isBrowserKey({ code, ctrlKey: !!mods.ctrl, altKey: !!mods.alt, metaKey: false });

describe('isBrowserKey', () => {
	it('stops reload, print, find and back', () => {
		expect(press('F5')).toBe(true);
		expect(press('KeyR', { ctrl: true })).toBe(true);
		expect(press('KeyP', { ctrl: true })).toBe(true);
		expect(press('KeyF', { ctrl: true })).toBe(true);
		expect(press('ArrowLeft', { alt: true })).toBe(true);
		expect(press('BrowserBack')).toBe(true);
		expect(press('F7')).toBe(true);
	});

	it('leaves editing keys alone', () => {
		for (const code of ['KeyA', 'KeyC', 'KeyV', 'KeyX', 'KeyZ', 'KeyY', 'Enter', 'ArrowLeft']) {
			expect(press(code, { ctrl: true })).toBe(false);
		}
		expect(press('KeyR')).toBe(false);
		expect(press('ArrowLeft')).toBe(false);
	});

	it('leaves Alt+Up and Alt+Down to move lines, and AltGr letters alone', () => {
		expect(press('ArrowUp', { alt: true })).toBe(false);
		expect(press('ArrowDown', { alt: true })).toBe(false);
		// AltGr arrives as Ctrl+Alt on Windows.
		expect(press('KeyR', { ctrl: true, alt: true })).toBe(false);
	});
});
