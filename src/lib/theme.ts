import type { ThemeSetting } from './settings';

export type { ThemeSetting };

/**
 * Light and Dark pin the theme with data-theme on <html>. System removes it,
 * so the CSS falls back to prefers-color-scheme, which follows Windows.
 */
export function applyTheme(
	setting: ThemeSetting,
	root: { dataset: DOMStringMap } = document.documentElement
): void {
	if (setting === 'system') {
		delete root.dataset.theme;
	} else {
		root.dataset.theme = setting;
	}
}
