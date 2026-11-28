// The new-note hotkey as the page sees it. Rust registers and saves it
// (src-tauri/src/hotkey.rs); these helpers record and display it.

type KeyPress = Pick<KeyboardEvent, 'code' | 'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey'>;

// KeyboardEvent.code values that Rust's shortcut parser knows.
const KEY =
	/^(Key[A-Z]|Digit[0-9]|F([1-9]|1[0-2])|Space|Backquote|Minus|Equal|BracketLeft|BracketRight|Semicolon|Quote|Comma|Period|Slash|Backslash)$/;

/** 'Ctrl+Alt+KeyN' from a key press, or null while it isn't a usable combination. */
export function acceleratorFrom(press: KeyPress): string | null {
	if (press.metaKey || !KEY.test(press.code)) return null;
	// Ctrl or Alt is required: a bare letter, or Shift and a letter, is typing.
	if (!press.ctrlKey && !press.altKey) return null;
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
