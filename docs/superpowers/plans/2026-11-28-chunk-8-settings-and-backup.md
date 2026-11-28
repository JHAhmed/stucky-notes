# Chunk 8: Settings and backup, implementation plan

> **For agentic workers:** built step by step in-session (the author's preference), one task at a time. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Settings view in the Dashboard: theme, note text size, note opacity (and frosted blur if the spike allows it), the new-note hotkey, default colour and layer for new notes, and start with Windows. It also has Markdown export and a JSON backup that restores by merging.

**Architecture:** Settings live in one JSON file (`settings.json`) through Tauri's store plugin, so Rust can read the hotkey and theme at launch and every window can read the rest. Every window applies the appearance settings (theme, text size, opacity) from the root layout and re-applies them when a `settings:changed` event arrives. Rust owns the hotkey: the Dashboard asks it to swap keys, and Rust saves the new one only if Windows accepts it. File work (picking a folder, writing, reading) happens in Rust commands that open the dialog themselves, so the page never hands Rust a path. Everything that can be pure (validating settings, turning key presses into accelerators, file names, backup parsing and merging) is a plain TS module with tests.

**Tech stack:** Tauri 2.12 (store, autostart and dialog plugins, 2.x lines), SvelteKit SPA with Svelte 5, Tailwind 4, Vitest with `node:sqlite`.

**Spec:** [What the Dashboard and Settings windows hold](../../wayfinder/tickets/dashboard-and-settings.md), [Note transparency and translucency](../../wayfinder/tickets/note-transparency.md), [Export and import formats](../../wayfinder/tickets/export-import.md), DESIGN.md (Settings, `switch`, `segmented`, `kbd`, icon map), and the decisions below.

## Decisions (2026-11-28)

- **Settings is a Dashboard view**: a third sidebar item after Notes and Trash. The tray gets a "Settings" item that opens the Dashboard on it. There is no separate Settings window.
- **Font size:** one setting for every note: Small 12px, Medium 14px (today's size, the default), Large 16px.
- **One chunk**, one branch (`chunk-8-settings`), one merge.
- **Frosted blur:** a spike comes first. If the blur follows the note's rounded shape, it ships as a switch, off by default. If it shows as a square box, it's dropped and only the opacity slider ships.
- **Restore merges, newer wins:** notes in the backup that the app doesn't have are added. For notes in both, the copy edited more recently is kept. Nothing is deleted, and it asks first.
- **Opacity** (the transparency ticket's proposed defaults, now confirmed): 30% to 100%, starts at 100%, and a note turns fully solid while the pointer is over it or it has focus.

## Global constraints

- Run cargo in PowerShell after the PATH refresh. Rust is indented 2 spaces.
- Checks before every commit: `bun run check`, `bunx eslint .`, `bunx prettier --check src`, `bun run test`, and in `src-tauri`, `cargo clippy --all-targets -- -D warnings` and `cargo fmt --check`. Run `svelte-autofixer` on every Svelte file touched.
- `dev` comes from `'$app/env'`. Shared types go in `.ts` files, not a `.svelte` `<script module>`.
- Rust never touches the notes database; JS does. Rust may read and write `settings.json`.
- Plugins: Rust and npm sides must be the 2.x lines that match each other (crates.io's newest are 3.0 alphas for Tauri 3; don't take those). After `bun tauri add`, delete any capability file it creates, move the plugin out of a target-specific block into `[dependencies]`, and pin `major.minor`.
- Explain each new Tauri idea in the hand-over (the author is new to Tauri).
- Commits end with the `Co-Authored-By` line.

## File map

| File                                                                          | What changes                                                         |
| ----------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `src/lib/settings.ts` (+ test)                                                | Settings type, defaults, `readSettings` validation, load/save/listen |
| `src/lib/appearance.ts`                                                       | Applies theme, text size and opacity to a window                     |
| `src/lib/hotkey.ts` (+ test)                                                  | Key press → accelerator string, accelerator → `Kbd` keys             |
| `src/lib/backup.ts` (+ test)                                                  | Markdown file names and contents, backup format, parse and merge     |
| `src/lib/notes.ts` (+ test)                                                   | `upsertNote`                                                         |
| `src/lib/ui/Switch.svelte`, `Slider.svelte`, `Swatches.svelte`                | New controls (Swatches also inside ColorPicker)                      |
| `src/lib/ui/SettingsGroup.svelte`, `SettingsRow.svelte`, `HotkeyInput.svelte` | Settings building blocks                                             |
| `src/lib/ui/SettingsView.svelte`                                              | The Settings view                                                    |
| `src/lib/ui/Sidebar.svelte`, `src/lib/dashboard.ts`                           | Settings nav item, `View` gains `'settings'`, hotkey from settings   |
| `src/routes/+layout.svelte`, `src/app.html`                                   | Appearance in every window; theme set before first paint             |
| `src/routes/+page.svelte`                                                     | Settings state, view switching from the tray                         |
| `src/routes/note/[id]/+page.svelte`                                           | New-note defaults, opacity, reload on `'all'`                        |
| `src/routes/layout.css`                                                       | `type-note-body` reads `--note-font-size`                            |
| `src-tauri/src/settings.rs` (new)                                             | Reading the store; `set_theme`                                       |
| `src-tauri/src/hotkey.rs` (new)                                               | Registering the saved hotkey; `hotkey_status`, `set_hotkey`          |
| `src-tauri/src/files.rs` (new)                                                | `export_markdown`, `save_backup`, `open_backup`                      |
| `src-tauri/src/app_windows.rs`, `tray.rs`, `lib.rs`                           | `open_main(view)`, tray Settings item, plugins and commands          |
| `src-tauri/capabilities/*.json`                                               | `store:default` everywhere; autostart for the Dashboard              |

---

### Task 1: Spike: does the frosted blur follow a rounded note?

**Tauri concepts:**

- **Window effects** (from chunk 7's Mica trial): `set_effects` asks Windows to draw a material such as Acrylic (a blur of what's behind) under a window. Windows draws it over the whole window rectangle.
- Our note is rounded paper inside an 8px transparent margin, so the question is whether the blur stays inside the paper or fills the square around it.

This is throwaway work on its own branch.

- [ ] **Step 1:** `git switch -c spike/note-blur` from `chunk-8-settings`.
- [ ] **Step 2:** In `build_note_window` add `.effects(tauri::window::EffectsBuilder::new().effect(tauri::window::Effect::Acrylic).build())`. On the note page, make the paper part see-through: `bg-[color-mix(in_srgb,var(--paper)_65%,transparent)]` in place of `bg-(--paper)`.
- [ ] **Step 3:** `bun tauri dev`. Put a note over a busy window and look at the corners and the 8px margin, in both themes. Also try `Effect::Blur`, the older effect.
- [ ] **Step 4: The author judges it.** It passes if the blur only shows inside the rounded paper (or the square edge is invisible). If it fails, try `radius` on the builder and `DWMWA_WINDOW_CORNER_PREFERENCE` once each.
- [ ] **Step 5:** Write the outcome down for Task 10, go back to `chunk-8-settings` and delete the spike branch.

---

### Task 2: The settings store

**Tauri concepts:**

- **Store plugin:** a key-value JSON file in the app's data folder. Rust and JS share one in-memory copy per file, so a value saved by JS is what Rust reads next.
- **Capabilities:** each window may only call the plugins its capability file lists, so every window type gets `store:default`.

**Files:** `src/lib/settings.ts`, `src/lib/settings.test.ts`, `src-tauri/src/settings.rs`, `lib.rs`, `Cargo.toml`, `package.json`, `capabilities/*.json`

**Interfaces (produces):**

```ts
export type ThemeSetting = 'system' | 'light' | 'dark'; // moved from theme.ts, re-exported there
export type NoteFontSize = 12 | 14 | 16;
export type Settings = {
	theme: ThemeSetting;
	noteFontSize: NoteFontSize;
	noteOpacity: number; // 30..100, whole percent
	noteBlur: boolean;
	defaultColor: NoteColor;
	defaultLayer: NoteLayer;
	hotkey: string; // an accelerator, e.g. 'Ctrl+Alt+KeyN'. Only Rust writes it.
};
export const DEFAULT_SETTINGS: Settings;
export function readSettings(raw: Record<string, unknown>): Settings;
export function loadSettings(): Promise<Settings>;
export type EditableSetting = Exclude<keyof Settings, 'hotkey'>;
export function saveSetting<K extends EditableSetting>(key: K, value: Settings[K]): Promise<void>;
export function onSettingsChanged(
	handler: (changes: Partial<Settings>) => void
): Promise<() => void>;
```

- [ ] **Step 1: Add the plugin.** `bun tauri add store`, then tidy as the global constraints say.
- [ ] **Step 2: The failing test.** `readSettings` keeps valid values and replaces anything missing or wrong with the default:

```ts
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
		const raw = { theme: 'blue', noteFontSize: 15, noteBlur: 'yes', defaultLayer: 'middle' };
		expect(readSettings(raw)).toEqual(DEFAULT_SETTINGS);
	});

	it('clamps opacity to 30..100 and rounds it', () => {
		expect(readSettings({ noteOpacity: 5 }).noteOpacity).toBe(30);
		expect(readSettings({ noteOpacity: 140 }).noteOpacity).toBe(100);
		expect(readSettings({ noteOpacity: 72.6 }).noteOpacity).toBe(73);
	});

	it('keeps any non-empty hotkey string (Rust validated it)', () => {
		expect(readSettings({ hotkey: 'Ctrl+Shift+KeyJ' }).hotkey).toBe('Ctrl+Shift+KeyJ');
		expect(readSettings({ hotkey: '' }).hotkey).toBe('Ctrl+Alt+KeyN');
	});
});
```

- [ ] **Step 3: `src/lib/settings.ts`**

```ts
import { emit, listen } from '@tauri-apps/api/event';
import { load } from '@tauri-apps/plugin-store';
import type { NoteColor, NoteLayer } from './notes';

// ...types from Interfaces above...

export const DEFAULT_SETTINGS: Settings = {
	theme: 'system',
	noteFontSize: 14,
	noteOpacity: 100,
	noteBlur: false,
	defaultColor: 'yellow',
	defaultLayer: 'desktop',
	hotkey: 'Ctrl+Alt+KeyN'
};

const COLORS: NoteColor[] = ['yellow', 'mint', 'sky', 'pink', 'lilac', 'peach'];

function oneOf<T>(value: unknown, options: readonly T[], fallback: T): T {
	return options.includes(value as T) ? (value as T) : fallback;
}

/** Valid stored values pass; anything else becomes the default. */
export function readSettings(raw: Record<string, unknown>): Settings {
	const d = DEFAULT_SETTINGS;
	const opacity = typeof raw.noteOpacity === 'number' ? raw.noteOpacity : d.noteOpacity;
	return {
		theme: oneOf(raw.theme, ['system', 'light', 'dark'] as const, d.theme),
		noteFontSize: oneOf(raw.noteFontSize, [12, 14, 16] as const, d.noteFontSize),
		noteOpacity: Math.round(Math.min(100, Math.max(30, opacity))),
		noteBlur: typeof raw.noteBlur === 'boolean' ? raw.noteBlur : d.noteBlur,
		defaultColor: oneOf(raw.defaultColor, COLORS, d.defaultColor),
		defaultLayer: oneOf(raw.defaultLayer, ['desktop', 'top'] as const, d.defaultLayer),
		hotkey: typeof raw.hotkey === 'string' && raw.hotkey !== '' ? raw.hotkey : d.hotkey
	};
}

// One file for every setting. autoSave is off: saveSetting writes at once.
const store = () => load('settings.json', { defaults: {}, autoSave: false });

export async function loadSettings(): Promise<Settings> {
	return readSettings(Object.fromEntries(await (await store()).entries()));
}

/** Saves one setting, then tells every window (this one too). */
export async function saveSetting<K extends EditableSetting>(key: K, value: Settings[K]) {
	const s = await store();
	await s.set(key, value);
	await s.save();
	await emit('settings:changed', { [key]: value });
}

export function onSettingsChanged(handler: (changes: Partial<Settings>) => void) {
	return listen<Partial<Settings>>('settings:changed', ({ payload }) => handler(payload));
}
```

`theme.ts` keeps `applyTheme` and re-exports `ThemeSetting` from `settings.ts`, so `/dev/design` and its test still work.

- [ ] **Step 4: Rust reads the store.** `src-tauri/src/settings.rs`:

```rust
use serde_json::Value;
use tauri::{AppHandle, Runtime};
use tauri_plugin_store::StoreExt;

pub const FILE: &str = "settings.json";

/// A saved setting, or None if it's missing or the store can't be read.
pub fn get<R: Runtime>(app: &AppHandle<R>, key: &str) -> Option<Value> {
  app.store(FILE).ok()?.get(key)
}
```

- [ ] **Step 5: Capabilities.** Add `"store:default"` to `default.json`, `notes.json` and `chores.json`.
- [ ] **Step 6:** Tests pass, checks pass, commit "Settings store: one JSON file Rust and every window can read".

---

### Task 3: Appearance in every window

**Tauri concepts:**

- **App theme:** `app.set_theme(Some(Theme::Dark))` forces every window's native parts (title bar, scrollbars, WebView2's `prefers-color-scheme`) to a theme; `None` follows Windows again.
- **localStorage across windows:** every window of the app is the same web origin, so they share localStorage. That gives a cached theme a tiny script can apply before the page paints.

**Files:** `src/lib/appearance.ts`, `src/routes/+layout.svelte`, `src/app.html`, `src/routes/layout.css`, `src/routes/note/[id]/+page.svelte`, `src-tauri/src/settings.rs`, `app_windows.rs`, `lib.rs`

- [ ] **Step 1: `src/lib/appearance.ts`**

```ts
import { applyTheme } from './theme';
import type { Settings } from './settings';

/** Puts the appearance settings on this window's <html>. */
export function applyAppearance(settings: Partial<Settings>, root = document.documentElement) {
	if (settings.theme) {
		applyTheme(settings.theme, root);
		try {
			localStorage.setItem('theme', settings.theme);
		} catch {
			// Storage blocked: the next window may flash the system theme once.
		}
	}
	if (settings.noteFontSize)
		root.style.setProperty('--note-font-size', `${settings.noteFontSize}px`);
	if (settings.noteOpacity)
		root.style.setProperty('--note-opacity', `${settings.noteOpacity / 100}`);
}
```

- [ ] **Step 2: Every window applies it.** In `+layout.svelte`, `onMount`: `loadSettings().then(applyAppearance)` and `onSettingsChanged(applyAppearance)`, removed on unmount.
- [ ] **Step 3: No theme flash.** In `app.html`'s `<head>`, before `%sveltekit.head%`:

```html
<script>
	// The theme from Settings, before the first paint (src/lib/appearance.ts caches it).
	try {
		const theme = localStorage.getItem('theme');
		if (theme === 'light' || theme === 'dark') document.documentElement.dataset.theme = theme;
	} catch {}
</script>
```

- [ ] **Step 4: Text size.** In `layout.css`, `type-note-body`'s `font-size: 14px` becomes `font-size: var(--note-font-size, 14px)`.
- [ ] **Step 5: Opacity, solid while in use.** On the note page's `<article>`: `style:opacity={focused ? undefined : 'var(--note-opacity, 1)'}`, plus `group-hover:opacity-100! transition-opacity duration-150`. The Dashboard pane doesn't fade.
- [ ] **Step 6: Rust follows the theme.** In `settings.rs`:

```rust
/// The theme setting as Tauri's: None follows Windows.
pub fn theme_of(value: Option<&str>) -> Option<Theme> {
  match value {
    Some("light") => Some(Theme::Light),
    Some("dark") => Some(Theme::Dark),
    _ => None,
  }
}

/// Settings' theme picker: every window's native parts follow, and the
/// Dashboard's title bar re-tints.
#[tauri::command]
pub fn set_theme(app: AppHandle, theme: String) {
  app.set_theme(theme_of(Some(&theme)));
  crate::app_windows::retint_main(&app);
}
```

- At startup in `setup`, call `app.set_theme(theme_of(get(app, "theme").as_ref().and_then(Value::as_str)))` before anything opens.
- In `app_windows.rs`, the `ThemeChanged` handler and a new `pub fn retint_main(app)` both tint with `window.theme()`, not the event's payload, so a forced theme wins over Windows switching.
- Add a unit test for `theme_of`.
- `SettingsView` calls `invoke('set_theme', { theme })` after `saveSetting('theme', …)`.

- [ ] **Step 7:** Checks, commit "Appearance settings reach every window: theme, note text size, opacity".

---

### Task 4: The hotkey, owned by Rust

**Tauri concepts:**

- **Global shortcuts** are registered with Windows. Registering fails if another app holds the same keys. That's why Rust tries the new key first and only saves it if Windows accepts it.
- **Managed state:** `app.manage(Hotkey(...))` keeps a value Rust commands can reach through `State<Hotkey>`.

**Files:** `src-tauri/src/hotkey.rs`, `lib.rs`, `src/lib/hotkey.ts` (+ test)

- [ ] **Step 1: Rust, `src-tauri/src/hotkey.rs`**

```rust
use std::sync::Mutex;
use serde::Serialize;
use tauri::{AppHandle, Manager, State};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut};
use tauri_plugin_store::StoreExt;

pub const DEFAULT: &str = "Ctrl+Alt+KeyN";

#[derive(Clone, Serialize)]
pub struct Status {
  accelerator: String,
  // False when another app owns the keys: Settings says so.
  registered: bool,
}

pub struct Hotkey(Mutex<Status>);

/// At launch: the saved key (or the default), registered if Windows allows.
pub fn register_saved(app: &AppHandle) {
  let saved = crate::settings::get(app, "hotkey")
    .and_then(|value| value.as_str().map(str::to_owned))
    .filter(|text| text.parse::<Shortcut>().is_ok())
    .unwrap_or_else(|| DEFAULT.to_owned());
  let registered = register(app, &saved).is_ok();
  if !registered {
    log::warn!("Couldn't register {saved}");
  }
  app.manage(Hotkey(Mutex::new(Status { accelerator: saved, registered })));
}

fn register(app: &AppHandle, accelerator: &str) -> Result<(), String> {
  let shortcut: Shortcut = accelerator.parse().map_err(|_| "unsupported".to_owned())?;
  app.global_shortcut().register(shortcut).map_err(|_| "taken".to_owned())
}

#[tauri::command]
pub fn hotkey_status(state: State<Hotkey>) -> Status {
  state.0.lock().map(|s| s.clone()).unwrap_or(Status { accelerator: DEFAULT.into(), registered: false })
}

/// Swaps the new-note key. Errors "unsupported" or "taken"; the old key stays.
#[tauri::command]
pub fn set_hotkey(app: AppHandle, state: State<Hotkey>, accelerator: String) -> Result<(), String> {
  let mut status = state.0.lock().map_err(|e| e.to_string())?;
  let _ = app.global_shortcut().unregister_all();
  if let Err(error) = register(&app, &accelerator) {
    if status.registered {
      let _ = register(&app, &status.accelerator);
    }
    return Err(error);
  }
  let store = app.store(crate::settings::FILE).map_err(|e| e.to_string())?;
  store.set("hotkey", accelerator.clone());
  store.save().map_err(|e| e.to_string())?;
  *status = Status { accelerator, registered: true };
  Ok(())
}
```

- `lib.rs`: the shortcut handler no longer compares against a fixed key. It's the only one registered, so any `Pressed` makes a note. `setup` calls `hotkey::register_saved` in place of today's registration. Both commands join the handler list.
- A test: `"Ctrl+Alt+KeyN".parse::<Shortcut>()` equals `Shortcut::new(Some(Modifiers::CONTROL | Modifiers::ALT), Code::KeyN)`, and `"Ctrl+Shift+Digit5"` parses.
- After a successful `set_hotkey`, the Dashboard emits `settings:changed` with `{ hotkey }` itself (Rust saved it), so the sidebar's keys update.

- [ ] **Step 2: JS helpers, `src/lib/hotkey.ts`, test first.**

```ts
type KeyPress = {
	ctrlKey: boolean;
	altKey: boolean;
	shiftKey: boolean;
	metaKey: boolean;
	code: string;
};

// KeyboardEvent.code values the Rust side parses (global-hotkey's names).
const KEY =
	/^(Key[A-Z]|Digit[0-9]|F([1-9]|1[0-2])|Space|Backquote|Minus|Equal|BracketLeft|BracketRight|Semicolon|Quote|Comma|Period|Slash|Backslash)$/;

/** 'Ctrl+Alt+KeyN' from a key press, or null while it isn't a usable combination yet. */
export function acceleratorFrom(press: KeyPress): string | null {
	if (press.metaKey || !KEY.test(press.code)) return null;
	// Ctrl or Alt is required: a bare letter, or Shift+letter, would type into every app.
	if (!press.ctrlKey && !press.altKey) return null;
	const mods = [press.ctrlKey && 'Ctrl', press.altKey && 'Alt', press.shiftKey && 'Shift'];
	return [...mods.filter(Boolean), press.code].join('+');
}

const NAMES: Record<string, string> = {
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
	return accelerator.split('+').map((part) => NAMES[part] ?? part.replace(/^(Key|Digit)/, ''));
}
```

Tests: Ctrl+Alt+N gives `'Ctrl+Alt+KeyN'`; Shift order is Ctrl, Alt, Shift; a modifier-only press (`code: 'ControlLeft'`) gives null; Shift+K alone gives null; Win+K gives null; `keysOf('Ctrl+Shift+Digit5')` gives `['Ctrl', 'Shift', '5']`; `keysOf('Alt+Space')` gives `['Alt', 'Space']`.

- [ ] **Step 3:** The Sidebar's and empty state's `['Ctrl', 'Alt', 'N']` become `keysOf(settings.hotkey)`, as is the rail's tooltip text.
- [ ] **Step 4:** Checks, commit "The new-note hotkey is saved and can change; Rust keeps the old one if the new one is taken".

---

### Task 5: Start with Windows

**Tauri concepts:**

- **Autostart plugin:** adds or removes the app in Windows' startup list (a registry entry). Windows itself is the source of truth, so nothing goes in `settings.json`: the switch reads `isEnabled()` each time Settings opens.
- In `bun tauri dev` it registers the debug exe. Turn it off again after testing.

- [ ] **Step 1:** `bun tauri add autostart`, tidy, then init it in `lib.rs` with no extra arguments.
- [ ] **Step 2:** In `default.json` (the Dashboard only): `"autostart:allow-enable"`, `"autostart:allow-disable"`, `"autostart:allow-is-enabled"`.
- [ ] **Step 3:** Commit with Task 6, where the switch lives.

---

### Task 6: The Settings view

**Files:** `Switch.svelte`, `Slider.svelte`, `Swatches.svelte`, `SettingsGroup.svelte`, `SettingsRow.svelte`, `HotkeyInput.svelte`, `SettingsView.svelte`, `Sidebar.svelte`, `dashboard.ts`, `+page.svelte`, `ColorPicker.svelte`, `app_windows.rs`, `tray.rs`, note page

- [ ] **Step 1: Controls.**
  - **`Switch`:** a `<button role="switch" aria-checked>` per DESIGN.md: 36 × 20, a sunken `hairline-strong` track when off, the marigold gradient when on, and a white 16px thumb with a small shadow that slides 16px (120ms). Props: `checked`, `label`, `onchange(checked)`, `disabled`.
  - **`Slider`:** a native `<input type="range">` (keyboard and screen readers for free), styled with a 4px sunken track, a marigold fill up to the thumb (a gradient stop at the value), and a 16px white raised thumb. Props: `value`, `min`, `max`, `step`, `label`, `onchange(value)` (fires on `change`, not on every `input`, so the store isn't written 70 times per drag). It shows the value as `type-caption` "72%" to its right.
  - **`Swatches`:** the six 20px swatches pulled out of `ColorPicker` (same look, ringed current one with a `check`). `ColorPicker` uses it inside its popover. Props: `value`, `onpick(color)`.
  - **`SettingsGroup`:** a `type-label` label (sentence case) above a card (`bg-surface shadow-card rounded-lg`) whose rows are divided by hairlines.
  - **`SettingsRow`:** 20px icon, name in `type-body-strong`, an optional `type-caption text-ink-subtle` description, and the control (a snippet) on the right. Rows are 56px tall at least, with 16px padding. Below 480px the control wraps under the text.
  - **`HotkeyInput`:** shows the keys as `Kbd` and a "Change" button. While recording, it says "Press the new keys" in `ink-muted`. `keydown` on the window is captured (`preventDefault`); Escape cancels. The first press where `acceleratorFrom` gives a value calls `onchange(accelerator)`. A `error` prop shows `type-caption text-danger` under the row: "Another app is using those keys. Try another." or "Those keys can't be used."
- [ ] **Step 2: The view.** `SettingsView.svelte` gets `settings` and `onchange(key, value)` from the page. It loads `hotkey_status` and `isEnabled()` itself on mount. Groups and rows:

| Group      | Row                                                                   | Icon            | Control                           |
| ---------- | --------------------------------------------------------------------- | --------------- | --------------------------------- |
| Appearance | Theme                                                                 | `sun` / `moon`  | Segmented: System / Light / Dark  |
| Appearance | Note text size                                                        | `note-text`     | Segmented: Small / Medium / Large |
| Appearance | Note opacity ("Notes turn solid while you use them")                  | `eye`           | Slider 30–100, step 5             |
| Appearance | Frosted blur (only if Task 1 passed)                                  | `color-swatch`  | Switch                            |
| New notes  | Hotkey                                                                | `keyboard`      | HotkeyInput                       |
| New notes  | Colour                                                                | `color-swatch`  | Swatches                          |
| New notes  | Layer                                                                 | `stack`         | Segmented: On desktop / On top    |
| General    | Start with Windows                                                    | `clock`         | Switch                            |
| Backup     | Export as Markdown ("Every note as a .md file, in a folder you pick") | `file-download` | Button "Export…" (Task 7)         |
| Backup     | Back up ("Everything in one file you can restore from")               | `file-download` | Button "Back up…" (Task 8)        |
| Backup     | Restore ("Adds notes from a backup; newer copies win")                | `file-upload`   | Button "Restore…" (Task 8)        |

The view is a scrolling single column, at most 560px wide, on the canvas (no content card), with the `type-title` "Settings" above the groups and 24px between groups. If `hotkey_status` says it isn't registered, the Hotkey row shows the "Another app is using those keys" error from the start.

- [ ] **Step 3: The page.** `View` (in `dashboard.ts`) gains `'settings'`. The page loads settings on mount and listens for `settings:changed`. Its `onchange` sets the value locally, then calls `saveSetting`, plus `invoke('set_theme')` for the theme. In the settings view, `<main>` shows `SettingsView` in place of the card and pane. `Sidebar` gets a Settings `NavItem` (`settings` icon) after Trash, and a `hotkey` prop.
- [ ] **Step 4: The tray opens it.** `open_main(app, view: Option<&str>)` stores the wanted view in managed state `PendingView(Mutex<Option<String>>)`. If the window is already open, it also emits `dashboard:view`. A `take_view` command returns the pending view and clears it. The page calls `take_view` on mount and again on each `dashboard:view`. The tray menu gets "Settings" after "Dashboard". Every other caller passes `None`.
- [ ] **Step 5: New-note defaults.** The note page's `createAtCursor` loads settings and passes `color: settings.defaultColor, layer: settings.defaultLayer` to `createNote`.
- [ ] **Step 6:** Autofixer on every new or changed component, checks, commit "Settings view: theme, text size, opacity, hotkey, new-note defaults, start with Windows".

---

### Task 7: Markdown export

**Tauri concepts:**

- **Dialog plugin, from Rust:** `app.dialog().file().blocking_pick_folder()` shows Windows' folder picker and waits. It runs inside an `async` command, which Tauri runs off the main thread, so the wait doesn't freeze the app. The page never sends Rust a path, so a page can't ask Rust to write just anywhere.

**Files:** `src/lib/backup.ts` (+ test), `src-tauri/src/files.rs`, `lib.rs`

- [ ] **Step 1:** `bun tauri add dialog`, then tidy. No capability is needed: only Rust calls it.
- [ ] **Step 2: Test first, then `markdownFiles`.**

```ts
export type ExportFile = { name: string; content: string };

/** One .md per note outside the Trash. Content is stored as Markdown already
 *  (checklists as "- [ ] task"), so it goes out as-is. */
export function markdownFiles(notes: Note[]): ExportFile[];
```

Names come from `firstLine(note)`:

- Strip `<>:"/\|?*` and control characters, squeeze spaces, trim, drop trailing dots and spaces, and cut to 60 characters.
- An empty name becomes "Untitled note". Windows' reserved names (CON, PRN, AUX, NUL, COM1–9, LPT1–9, any case) get " note" added.
- Repeats become "Name (2)", "Name (3)", compared without case, since Windows names ignore case.
- Content ends with one newline.

Tests cover each rule, plus a checklist note keeping its `- [x]` lines and trashed notes being left out.

- [ ] **Step 3: Rust, `files.rs`.**

```rust
#[derive(serde::Deserialize)]
pub struct ExportFile {
  name: String,
  content: String,
}

/// Asks for a folder, makes "Stucky Notes export <stamp>" inside it (so it
/// never overwrites your files), and writes one file per note. Returns the
/// new folder, or None if you cancelled.
#[tauri::command]
pub async fn export_markdown(app: AppHandle, files: Vec<ExportFile>, stamp: String) -> Result<Option<String>, String>
```

Each name is checked again in Rust: no path separators, no `..`, and it must end in `.md` once Rust adds the extension. Otherwise the file is refused. The page passes `stamp` (`2026-11-28 1432`), so Rust needs no date crate.

- [ ] **Step 4:** The "Export…" button calls it. Afterwards the row's description reads "Exported 12 notes" with a "Show folder" link (opener's `revealItemInDir`), or shows the error.
- [ ] **Step 5:** Checks, commit "Export every note as Markdown into a folder you pick".

---

### Task 8: Backup and restore

**Files:** `src/lib/backup.ts` (+ test), `src/lib/notes.ts` (+ test), `files.rs`, `SettingsView.svelte`, note page

- [ ] **Step 1: The format, test first.**

```ts
export type Backup = { app: 'stucky-notes'; format: 1; exportedAt: number; notes: Note[] };

export function makeBackup(notes: Note[], now: number): string; // pretty JSON, Trash included
/** Throws "Not a Stucky Notes backup" / "Made by a newer version". Invalid notes are skipped and counted. */
export function parseBackup(text: string): { notes: Note[]; skipped: number };
export type Merge = { write: Note[]; added: number; updated: number; unchanged: number };
/** Newer wins by updatedAt; a tie keeps the app's copy. Notes only in the app are untouched. */
export function mergeBackup(current: Note[], incoming: Note[]): Merge;
```

`parseBackup` checks each note field by field. It needs a string `id`, a known kind, colour and layer, numbers or null for the geometry, and numbers for the times. Tests cover a round trip, a foreign JSON file, `format: 2`, a broken note being skipped, and all three merge cases (add, newer replaces, older ignored).

- [ ] **Step 2: `upsertNote(db, note)`** in `notes.ts`, test first. It inserts every column, or updates every column on a conflicting `id`, keeping the incoming `updated_at` and `deleted_at`. Tested with the in-memory database: insert, overwrite, and Trash state carried over.
- [ ] **Step 3: Rust.** `save_backup(app, contents, file_name)` shows a save dialog for a `.json` named like `stucky-notes-backup-2026-11-28.json` and writes it. `open_backup(app)` shows an open dialog filtered to `.json`, refuses files over 50 MB, and returns the text. Both return `None` on cancel.
- [ ] **Step 4: Restore flow.**
  1. Open the file and parse it.
  2. Merge with `listNotes` + `listTrash`.
  3. Confirm with `Dialog` (confirm label "Restore"): "Restore from this backup? 5 notes will be added and 3 replaced by newer copies. Nothing will be deleted."
  4. Write each note with `upsertNote`, then `announceChange('all')`.
  5. Open every visible note outside the Trash with `openNoteWindow(id)`. A note that's already open just shows.
  6. Report "Restored: 5 added, 3 updated" in the row.

  If nothing would change, skip the dialog and say "Everything in this backup is already here."

- [ ] **Step 5: Note windows hear `'all'`.** The note page's `onNoteChanged` reloads on `id === params.id || id === 'all'`. Its existing reload already destroys the window if the note is now hidden or trashed.
- [ ] **Step 6:** Checks, commit "JSON backup and a restore that merges, newer copies winning".

---

### Task 9: Frosted blur (only if Task 1 passed)

If the spike failed, skip to Task 10 and record why.

- [ ] A `set_note_blur(window, on)` command sets or clears the Acrylic effect on the calling note window, in whatever form the spike found works.
- [ ] The note page calls it in `setUp` and on `settings:changed` with `noteBlur`. While it's on, the paper uses the see-through mix from the spike, and the note ink keeps at least 7:1 contrast over a white and a black background (check both with the contrast script).
- [ ] The switch joins Appearance. Commit "Frosted blur for notes, off by default".

---

### Task 10: Checklist (the author runs it in `bun tauri dev`)

1. The sidebar shows Settings with its icon; the tray's Settings opens the Dashboard on it, whether the Dashboard was open or not.
2. **Theme:** System / Light / Dark change the Dashboard, the open notes and the title bar at once. They survive a restart with no flash of the other theme.
3. **Note text size:** Small / Medium / Large change every open note and the pane at once.
4. **Opacity:** at 40%, notes fade and turn solid under the pointer or with focus. The setting survives a restart.
5. **Blur:** on and off, if it shipped.
6. **Hotkey:** change to Ctrl+Shift+J and it makes notes; the old one no longer does. Picking a key another app holds shows the error and keeps the old key. The sidebar's keys update.
7. **New notes:** a new note uses the chosen colour and layer.
8. **Start with Windows:** the switch reflects Windows' startup list (Task Manager → Startup apps). Turn it off after testing.
9. **Export:** a folder appears with one `.md` per note, names cleaned up; checklists read as Markdown task lists.
10. **Back up, then restore:** edit a note, restore the older backup, and the newer edit stays. Delete a note forever, restore, and it comes back. Restoring the same file twice says nothing changed.
11. **Dark mode and narrow windows:** Settings reads well at 720px and in both themes.

---

### Task 11: Record the results

- [ ] **Roadmap:** row 8 starts with **Done.**; the "Frosted blur" open item gets its outcome.
- [ ] **Tickets:**
  - `note-transparency.md`: defaults confirmed, blur outcome.
  - `dashboard-and-settings.md`: Settings is a Dashboard view; font size; default colour.
  - `export-import.md`: restore merges, newer wins; Markdown goes into a new dated folder.
- [ ] **DESIGN.md:**
  - Settings lives in the Dashboard, on the canvas, at most 560px wide.
  - The `slider` spec.
  - `{typography.note-body}` follows the 12 / 14 / 16 setting.
  - The tray menu gains Settings.
  - Translucency reflects the blur outcome.
  - The welcome window (chunk 9) reuses `Switch`.
- [ ] Prettier on docs, commit "Chunk 8 done; record the settings, backup and blur outcome".
