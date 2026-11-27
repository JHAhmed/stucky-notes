import { describe, expect, it } from 'vitest';
import { applyTheme } from './theme';

// A stand-in for <html>: applyTheme only touches its dataset.
const fakeRoot = (theme?: string) => ({ dataset: (theme ? { theme } : {}) as DOMStringMap });

describe('applyTheme', () => {
	it('sets data-theme for Light', () => {
		const root = fakeRoot();
		applyTheme('light', root);
		expect(root.dataset.theme).toBe('light');
	});

	it('sets data-theme for Dark', () => {
		const root = fakeRoot('light');
		applyTheme('dark', root);
		expect(root.dataset.theme).toBe('dark');
	});

	it('removes data-theme for System, so Windows decides', () => {
		const root = fakeRoot('dark');
		applyTheme('system', root);
		expect('theme' in root.dataset).toBe(false);
	});
});
