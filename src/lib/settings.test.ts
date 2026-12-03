import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, readSettings } from './settings';

describe('readSettings', () => {
	it('gives the defaults for an empty store', () => {
		expect(readSettings({})).toEqual(DEFAULT_SETTINGS);
	});

	it('keeps valid values', () => {
		const raw = { theme: 'dark', noteFontSize: 16, noteOpacity: 60, defaultColor: 'sky' };
		expect(readSettings(raw)).toMatchObject(raw);
	});

	it('replaces values of the wrong kind', () => {
		const raw = { theme: 'blue', noteFontSize: 15, defaultLayer: 'middle' };
		expect(readSettings(raw)).toEqual(DEFAULT_SETTINGS);
	});

	it('clamps opacity to 30..100 and rounds it', () => {
		expect(readSettings({ noteOpacity: 5 }).noteOpacity).toBe(30);
		expect(readSettings({ noteOpacity: 140 }).noteOpacity).toBe(100);
		expect(readSettings({ noteOpacity: 72.6 }).noteOpacity).toBe(73);
		expect(readSettings({ noteOpacity: Number.NaN }).noteOpacity).toBe(100);
	});

	it('keeps any non-empty hotkey string (Rust validated it)', () => {
		expect(readSettings({ hotkey: 'Ctrl+Shift+KeyJ' }).hotkey).toBe('Ctrl+Shift+KeyJ');
		expect(readSettings({ hotkey: '' }).hotkey).toBe('Ctrl+Alt+KeyN');
	});

	it('keeps notes up through Win+D unless turned off', () => {
		expect(readSettings({}).surviveShowDesktop).toBe(true);
		expect(readSettings({ surviveShowDesktop: false }).surviveShowDesktop).toBe(false);
		expect(readSettings({ surviveShowDesktop: 0 }).surviveShowDesktop).toBe(true);
	});

	it('drops settings it no longer has, such as noteBlur (N-01)', () => {
		expect(readSettings({ noteBlur: true })).not.toHaveProperty('noteBlur');
		expect(DEFAULT_SETTINGS).not.toHaveProperty('noteBlur');
	});

	it('keeps welcomed only when it is a boolean', () => {
		expect(readSettings({}).welcomed).toBe(false);
		expect(readSettings({ welcomed: true }).welcomed).toBe(true);
		expect(readSettings({ welcomed: 'yes' }).welcomed).toBe(false);
	});
});
