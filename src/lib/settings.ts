import { emit, listen } from '@tauri-apps/api/event';
import { load } from '@tauri-apps/plugin-store';
import { NOTE_COLORS, NOTE_LAYERS, type NoteColor, type NoteLayer } from './notes';

// Every setting lives in one file, settings.json, through Tauri's store
// plugin. Rust reads it too (src-tauri/src/settings.rs): the theme and the
// hotkey at launch.

export type ThemeSetting = 'system' | 'light' | 'dark';
export type NoteFontSize = 12 | 14 | 16;

export type Settings = {
	theme: ThemeSetting;
	noteFontSize: NoteFontSize;
	/** Whole percent, 30 to 100. */
	noteOpacity: number;
	noteBlur: boolean;
	defaultColor: NoteColor;
	defaultLayer: NoteLayer;
	/** An accelerator such as 'Ctrl+Alt+KeyN'. Only Rust writes it, once Windows accepts it. */
	hotkey: string;
	/** Desktop notes stay on screen through Win+D (src-tauri/src/show_desktop.rs). */
	surviveShowDesktop: boolean;
	/** Set once the welcome window has made its sample note (src/routes/welcome). */
	welcomed: boolean;
};

/** Everything the page may save itself; the hotkey goes through Rust. */
export type EditableSetting = Exclude<keyof Settings, 'hotkey'>;

export const DEFAULT_SETTINGS: Settings = {
	theme: 'system',
	noteFontSize: 14,
	noteOpacity: 100,
	noteBlur: false,
	defaultColor: 'yellow',
	defaultLayer: 'desktop',
	hotkey: 'Ctrl+Alt+KeyN',
	surviveShowDesktop: true,
	welcomed: false
};

function oneOf<T>(value: unknown, options: readonly T[], fallback: T): T {
	return options.includes(value as T) ? (value as T) : fallback;
}

/** Valid stored values pass; anything missing or wrong becomes the default. */
export function readSettings(raw: Record<string, unknown>): Settings {
	const d = DEFAULT_SETTINGS;
	const opacity = Number.isFinite(raw.noteOpacity) ? (raw.noteOpacity as number) : d.noteOpacity;
	return {
		theme: oneOf(raw.theme, ['system', 'light', 'dark'] as const, d.theme),
		noteFontSize: oneOf(raw.noteFontSize, [12, 14, 16] as const, d.noteFontSize),
		noteOpacity: Math.round(Math.min(100, Math.max(30, opacity))),
		noteBlur: typeof raw.noteBlur === 'boolean' ? raw.noteBlur : d.noteBlur,
		defaultColor: oneOf(raw.defaultColor, NOTE_COLORS, d.defaultColor),
		defaultLayer: oneOf(raw.defaultLayer, NOTE_LAYERS, d.defaultLayer),
		hotkey: typeof raw.hotkey === 'string' && raw.hotkey !== '' ? raw.hotkey : d.hotkey,
		surviveShowDesktop:
			typeof raw.surviveShowDesktop === 'boolean' ? raw.surviveShowDesktop : d.surviveShowDesktop,
		welcomed: raw.welcomed === true
	};
}

// autoSave is off because saveSetting writes straight away.
const store = () => load('settings.json', { defaults: {}, autoSave: false });

export async function loadSettings(): Promise<Settings> {
	const entries = await (await store()).entries();
	return readSettings(Object.fromEntries(entries));
}

/** Saves one setting, then tells every window, this one included. */
export async function saveSetting<K extends EditableSetting>(
	key: K,
	value: Settings[K]
): Promise<void> {
	const settings = await store();
	await settings.set(key, value);
	await settings.save();
	await announceSettings({ [key]: value });
}

/** Tells every window that settings changed (Rust saved the hotkey, say). */
export function announceSettings(changes: Partial<Settings>): Promise<void> {
	return emit('settings:changed', changes);
}

/** Calls handler with each change, from any window. Resolves to a stop function. */
export function onSettingsChanged(
	handler: (changes: Partial<Settings>) => void
): Promise<() => void> {
	return listen<Partial<Settings>>('settings:changed', ({ payload }) => handler(payload));
}
