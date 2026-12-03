import { describe, expect, it } from 'vitest';
import { sizeStep, stepped } from './text-size';

type Held = { ctrlKey?: boolean; altKey?: boolean; metaKey?: boolean };

const press = (key: string, code: string, held: Held = {}) =>
	sizeStep({ key, code, ctrlKey: true, altKey: false, metaKey: false, ...held });

describe('sizeStep', () => {
	it('knows the three keys, with Shift for + and on the number pad', () => {
		expect(press('=', 'Equal')).toBe('bigger');
		expect(press('+', 'Equal')).toBe('bigger');
		expect(press('+', 'NumpadAdd')).toBe('bigger');
		expect(press('-', 'Minus')).toBe('smaller');
		expect(press('-', 'NumpadSubtract')).toBe('smaller');
		expect(press('0', 'Digit0')).toBe('reset');
		expect(press('0', 'Numpad0')).toBe('reset');
	});

	it('follows what the key types on other layouts', () => {
		// German: + has its own key, and - sits where US has /.
		expect(press('+', 'BracketRight')).toBe('bigger');
		expect(press('-', 'Slash')).toBe('smaller');
		// French: the 0 key types à without Shift.
		expect(press('à', 'Digit0')).toBe('reset');
	});

	it('needs Ctrl alone: AltGr is Ctrl+Alt', () => {
		expect(press('=', 'Equal', { ctrlKey: false })).toBeNull();
		expect(press('=', 'Equal', { altKey: true })).toBeNull();
		expect(press('=', 'Equal', { metaKey: true })).toBeNull();
		expect(press('a', 'KeyA')).toBeNull();
	});
});

describe('stepped', () => {
	it('steps through the three sizes and stops at the ends', () => {
		expect(stepped(12, 'bigger')).toBe(14);
		expect(stepped(14, 'bigger')).toBe(16);
		expect(stepped(16, 'bigger')).toBe(16);
		expect(stepped(16, 'smaller')).toBe(14);
		expect(stepped(12, 'smaller')).toBe(12);
	});

	it('goes back to Medium', () => {
		expect(stepped(12, 'reset')).toBe(14);
		expect(stepped(16, 'reset')).toBe(14);
	});
});
