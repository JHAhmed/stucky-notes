// WebView2 is a browser underneath: left alone, F5 reloads a note, Ctrl+P
// prints it, Alt+Left goes "back" and right-click offers Back and Print.
// None of that belongs in a sticky-notes app, so the root layout turns them off.

type Keys = Pick<KeyboardEvent, 'code' | 'ctrlKey' | 'altKey' | 'metaKey'>;

// Ctrl+ these, with or without Shift: reload, print, find (and next), view
// source, save, open, downloads, history, bookmark, new window and tab.
const CTRL = new Set([
	'KeyR',
	'KeyP',
	'KeyF',
	'KeyG',
	'KeyU',
	'KeyS',
	'KeyO',
	'KeyJ',
	'KeyH',
	'KeyD',
	'KeyN',
	'KeyT',
	'F5'
]);

// On their own: reload, find next, caret browsing, and the keyboard's own
// browser keys.
const ALONE = new Set([
	'F5',
	'F3',
	'F7',
	'BrowserBack',
	'BrowserForward',
	'BrowserRefresh',
	'BrowserSearch',
	'BrowserHome'
]);

// Alt+ these: back, forward and home.
const ALT = new Set(['ArrowLeft', 'ArrowRight', 'Home']);

/**
 * A key the browser would act on. The app's own handlers run first (the
 * layout listens last), so a page can still use one, as the Dashboard does
 * with Ctrl+F and Ctrl+N: blocking only stops the browser.
 */
export function isBrowserKey(event: Keys): boolean {
	if (ALONE.has(event.code)) return true;
	if (event.ctrlKey && !event.altKey && CTRL.has(event.code)) return true;
	return event.altKey && !event.ctrlKey && !event.metaKey && ALT.has(event.code);
}

/** A place you type in, with its own Ctrl+Z. */
export function isTextField(target: EventTarget | null): boolean {
	return target instanceof HTMLElement && target.matches('input, textarea, [contenteditable]');
}

/** Right-click keeps its menu only where you type: Cut, Copy, Paste and spelling. */
export function keepsContextMenu(target: EventTarget | null): boolean {
	if (!(target instanceof Element)) return false;
	const field = target.closest('input, textarea, [contenteditable]');
	if (!field) return false;
	if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) return true;
	return (field as HTMLElement).isContentEditable;
}
