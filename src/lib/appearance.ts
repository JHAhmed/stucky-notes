import type { Settings } from './settings';
import { applyTheme } from './theme';

/**
 * Puts the appearance settings on this window's <html>: the theme, and the
 * CSS variables notes read (--note-font-size, --note-opacity). Takes a
 * partial, so a single change can be applied as it arrives.
 */
export function applyAppearance(
	settings: Partial<Settings>,
	root: HTMLElement = document.documentElement
): void {
	if (settings.theme) {
		applyTheme(settings.theme, root);
		// Cached for app.html, which applies it before the next window paints.
		try {
			localStorage.setItem('theme', settings.theme);
		} catch {
			// Storage blocked: a new window may show the system theme for a moment.
		}
	}
	if (settings.noteFontSize) {
		root.style.setProperty('--note-font-size', `${settings.noteFontSize}px`);
	}
	if (settings.noteOpacity) {
		root.style.setProperty('--note-opacity', `${settings.noteOpacity / 100}`);
	}
}
