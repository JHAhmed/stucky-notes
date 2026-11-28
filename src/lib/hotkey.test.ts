import { describe, expect, it } from 'vitest';
import { acceleratorFrom, heldKeys, keysOf, modifierOf, withHeld, type Modifier } from './hotkey';

const press = (
	code: string,
	mods: Partial<Record<'ctrl' | 'alt' | 'shift' | 'meta', boolean>>
) => ({
	code,
	ctrlKey: mods.ctrl ?? false,
	altKey: mods.alt ?? false,
	shiftKey: mods.shift ?? false,
	metaKey: mods.meta ?? false
});

describe('acceleratorFrom', () => {
	it('turns a key press into an accelerator', () => {
		expect(acceleratorFrom(press('KeyN', { ctrl: true, alt: true }))).toBe('Ctrl+Alt+KeyN');
		expect(acceleratorFrom(press('Digit5', { alt: true, shift: true }))).toBe('Alt+Shift+Digit5');
		expect(acceleratorFrom(press('F9', { ctrl: true, shift: true }))).toBe('Ctrl+Shift+F9');
	});

	it('orders the modifiers Ctrl, Alt, Shift', () => {
		expect(acceleratorFrom(press('KeyJ', { shift: true, ctrl: true }))).toBe('Ctrl+Shift+KeyJ');
	});

	it('waits while only modifiers are held', () => {
		expect(acceleratorFrom(press('ControlLeft', { ctrl: true }))).toBeNull();
		expect(acceleratorFrom(press('AltRight', { ctrl: true, alt: true }))).toBeNull();
	});

	it('needs two of Ctrl, Alt and Shift, so it takes no app’s own shortcut', () => {
		expect(acceleratorFrom(press('KeyK', {}))).toBeNull();
		expect(acceleratorFrom(press('KeyK', { shift: true }))).toBeNull();
		expect(acceleratorFrom(press('KeyN', { ctrl: true }))).toBeNull();
		expect(acceleratorFrom(press('KeyF', { alt: true }))).toBeNull();
	});

	it('leaves the Windows key to Windows', () => {
		expect(acceleratorFrom(press('KeyK', { meta: true, ctrl: true, alt: true }))).toBeNull();
	});

	it('refuses keys Rust can’t register', () => {
		expect(acceleratorFrom(press('Escape', { ctrl: true, alt: true }))).toBeNull();
		expect(acceleratorFrom(press('NumpadEnter', { ctrl: true, alt: true }))).toBeNull();
	});
});

describe('keysOf', () => {
	it('names the keys for the Kbd component', () => {
		expect(keysOf('Ctrl+Alt+KeyN')).toEqual(['Ctrl', 'Alt', 'N']);
		expect(keysOf('Ctrl+Shift+Digit5')).toEqual(['Ctrl', 'Shift', '5']);
		expect(keysOf('Alt+Space')).toEqual(['Alt', 'Space']);
		expect(keysOf('Ctrl+Alt+Backquote')).toEqual(['Ctrl', 'Alt', '`']);
	});
});

describe('heldKeys', () => {
	it('shows the modifiers held so far', () => {
		expect(heldKeys(press('ControlLeft', { ctrl: true }))).toEqual(['Ctrl']);
		expect(heldKeys(press('AltRight', { ctrl: true, alt: true }))).toEqual(['Ctrl', 'Alt']);
	});

	it('adds the key once one is pressed, like keysOf', () => {
		expect(heldKeys(press('KeyJ', { ctrl: true, alt: true }))).toEqual(['Ctrl', 'Alt', 'J']);
		expect(heldKeys(press('Slash', { shift: true }))).toEqual(['Shift', '/']);
	});

	it('shows the Windows key too, so you can see why it won’t take', () => {
		expect(heldKeys(press('KeyD', { meta: true }))).toEqual(['Win', 'D']);
	});

	it('leaves out keys a hotkey can’t use', () => {
		expect(heldKeys(press('Enter', { ctrl: true }))).toEqual(['Ctrl']);
	});

	it('leaves out the key when asked, for a key being let go', () => {
		expect(heldKeys(press('KeyJ', { ctrl: true }), false)).toEqual(['Ctrl']);
	});
});

describe('modifierOf and withHeld', () => {
	it('knows the modifier keys, left and right', () => {
		expect(modifierOf('ControlRight')).toBe('ctrl');
		expect(modifierOf('AltLeft')).toBe('alt');
		expect(modifierOf('MetaLeft')).toBe('meta');
		expect(modifierOf('KeyN')).toBeNull();
	});

	it('puts back the Ctrl and Alt that AltGr hides', () => {
		// Ctrl+Alt+N on US-International: the event says neither.
		const held = new Set<Modifier>(['ctrl', 'alt']);
		expect(acceleratorFrom(withHeld(press('KeyN', {}), held))).toBe('Ctrl+Alt+KeyN');
	});
});
