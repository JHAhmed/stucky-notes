import { DEFAULT_SETTINGS, loadSettings, saveSetting, type NoteFontSize } from './settings';

// Ctrl+=, Ctrl+- and Ctrl+0 (R-03) change the one note text size that
// Settings has, for every note. WebView2's own zoom keys are off.

type Keys = Pick<KeyboardEvent, 'key' | 'code' | 'ctrlKey' | 'altKey' | 'metaKey'>;

export type SizeStep = 'bigger' | 'smaller' | 'reset';

const SIZES: readonly NoteFontSize[] = [12, 14, 16];

/**
 * What the key types, not where it sits: + and - move between layouts. The 0
 * key counts by place too, since French types it with Shift.
 */
export function sizeStep(event: Keys): SizeStep | null {
	if (!event.ctrlKey || event.altKey || event.metaKey) return null;
	if (event.key === '0' || event.code === 'Digit0') return 'reset';
	if (event.key === '=' || event.key === '+') return 'bigger';
	return event.key === '-' ? 'smaller' : null;
}

export function stepped(size: NoteFontSize, step: SizeStep): NoteFontSize {
	if (step === 'reset') return DEFAULT_SETTINGS.noteFontSize;
	return SIZES[SIZES.indexOf(size) + (step === 'bigger' ? 1 : -1)] ?? size;
}

async function change(step: SizeStep) {
	const { noteFontSize } = await loadSettings();
	const next = stepped(noteFontSize, step);
	if (next !== noteFontSize) await saveSetting('noteFontSize', next);
}

// One at a time, so a second quick press starts from the first one's size.
let last: Promise<void> = Promise.resolve();

/** For a window's keydown handler. True if it was one of the three keys. */
export function onTextSizeKey(event: KeyboardEvent): boolean {
	const step = sizeStep(event);
	if (!step) return false;
	event.preventDefault();
	// `last` never rejects, so a failed save doesn't block the next press.
	// `changed` still does, and the root layout logs it.
	const changed = last.then(() => change(step));
	last = changed.then(
		() => {},
		() => {}
	);
	void changed.finally(() => {});
	return true;
}
