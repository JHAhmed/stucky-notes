// The new-note hotkey as the page sees it. Rust registers and saves it
// (src-tauri/src/hotkey.rs); these helpers record and display it.

import { invoke } from '@tauri-apps/api/core';

type KeyPress = Pick<KeyboardEvent, 'code' | 'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey'>;

// KeyboardEvent.code values that Rust's shortcut parser knows.
const KEY =
	/^(Key[A-Z]|Digit[0-9]|F([1-9]|1[0-2])|Space|Backquote|Minus|Equal|BracketLeft|BracketRight|Semicolon|Quote|Comma|Period|Slash|Backslash)$/;

export type Modifier = 'ctrl' | 'alt' | 'shift' | 'meta';

const MODIFIERS: Record<string, Modifier> = {
	ControlLeft: 'ctrl',
	ControlRight: 'ctrl',
	AltLeft: 'alt',
	AltRight: 'alt',
	ShiftLeft: 'shift',
	ShiftRight: 'shift',
	MetaLeft: 'meta',
	MetaRight: 'meta'
};

/** Which modifier a key is, from KeyboardEvent.code; null for other keys. */
export function modifierOf(code: string): Modifier | null {
	return MODIFIERS[code] ?? null;
}

/** The press with the modifiers you're holding added back. On layouts with
 *  AltGr, Windows reads Ctrl+Alt as AltGr, and for a key that types something
 *  with AltGr (Ctrl+Alt+N is ñ on US-International) the event reports neither
 *  Ctrl nor Alt. The global hotkey still sees Ctrl+Alt+N, so we track the
 *  modifier keys ourselves. */
export function withHeld(press: KeyPress, held: ReadonlySet<Modifier>): KeyPress {
	return {
		code: press.code,
		ctrlKey: press.ctrlKey || held.has('ctrl'),
		altKey: press.altKey || held.has('alt'),
		shiftKey: press.shiftKey || held.has('shift'),
		metaKey: press.metaKey || held.has('meta')
	};
}

/** 'Ctrl+Alt+KeyN' from a key press, or null while it isn't a usable combination. */
export function acceleratorFrom(press: KeyPress): string | null {
	if (press.metaKey || !KEY.test(press.code)) return null;
	// Two of Ctrl, Alt and Shift: one alone (Ctrl+N, Alt+F) is some app's
	// shortcut, and the hotkey works over every app.
	if ([press.ctrlKey, press.altKey, press.shiftKey].filter(Boolean).length < 2) return null;
	const modifiers = [press.ctrlKey && 'Ctrl', press.altKey && 'Alt', press.shiftKey && 'Shift'];
	return [...modifiers.filter(Boolean), press.code].join('+');
}

const SYMBOLS: Record<string, string> = {
	Backquote: '`',
	Minus: '-',
	Equal: '=',
	BracketLeft: '[',
	BracketRight: ']',
	Semicolon: ';',
	Quote: "'",
	Comma: ',',
	Period: '.',
	Slash: '/',
	Backslash: '\\'
};

/** ['Ctrl', 'Alt', 'N'] for the Kbd component. */
/** False while another app holds the new-note keys (Rust couldn't register
 *  them), so the page doesn't tell you to press keys that do nothing. */
export async function hotkeyWorks(): Promise<boolean> {
	const status = await invoke<{ registered: boolean }>('hotkey_status');
	return status.registered;
}

export function keysOf(accelerator: string): string[] {
	return accelerator.split('+').map((part) => SYMBOLS[part] ?? part.replace(/^(Key|Digit)/, ''));
}

/** What you're holding right now, for the live display while recording:
 *  ['Ctrl', 'Alt'], then ['Ctrl', 'Alt', 'J']. withKey is false on key up,
 *  when the key in the event is the one being let go. */
export function heldKeys(press: KeyPress, withKey = true): string[] {
	const keys = [
		press.metaKey && 'Win',
		press.ctrlKey && 'Ctrl',
		press.altKey && 'Alt',
		press.shiftKey && 'Shift'
	].filter((key) => key !== false);
	if (withKey && KEY.test(press.code)) keys.push(...keysOf(press.code));
	return keys;
}
