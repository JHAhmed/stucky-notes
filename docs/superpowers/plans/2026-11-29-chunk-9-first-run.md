# Chunk 9: First run, implementation plan

> **For agentic workers:** built step by step in-session (the author's preference), one task at a time. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The first time Stucky Notes starts, a small welcome window opens. It shows the new-note hotkey and has a "Start Stucky Notes when Windows starts" switch, off by default. A sample checklist note with things to try appears beside it.

**Architecture:** One flag, `welcomed`, lives in `settings.json`. At launch Rust reads it, and if it isn't `true` Rust opens a `welcome` window. The welcome page does the database work, because Rust never touches the database: it creates the sample note beside its own window, opens it, then sets `welcomed: true`. "Get started" closes the window. Working out where the sample note goes and what it says are pure functions with tests.

**Tech stack:** Tauri 2.12 (window builder, store and autostart plugins, capabilities), SvelteKit SPA with Svelte 5, Tailwind 4, Vitest.

**Spec:** [What happens on first launch](../../wayfinder/tickets/first-run.md), DESIGN.md (Welcome window, `switch`, `kbd`, `{typography.display-md}`), and the decisions below.

## Decisions (2026-11-29)

- **One button, "Get started".** It closes the welcome window. The sample note is already on the desktop beside it.
- **The sample note is a checklist of things to try:** make a note with the hotkey, drag it, find its buttons, pin it, recolour it, tick tasks, make a sub-task, find the Dashboard.
- **Always on first run.** The sample note is added even on a PC that already has notes. That includes the author's PC: it has no `welcomed` flag yet, so the first launch of this version shows the welcome once.
- **The sample note uses the new-note settings** (default colour and layer), like a note made with the hotkey.

## Global constraints

- Run cargo in PowerShell after the PATH refresh. Rust is indented 2 spaces.
- Checks before every commit: `bun run check`, `bunx eslint .`, `bunx prettier --check src`, `bun run test`, and in `src-tauri`, `cargo clippy --all-targets -- -D warnings` and `cargo fmt --check`. Run `svelte-autofixer` on every Svelte file touched.
- Rust never touches the notes database; JS does. Rust may read `settings.json`.
- Shared types go in `.ts` files. Imports use `#lib/...` in routes, relative paths inside `src/lib`.
- Python edits write with `newline=''` (the repo stores LF).
- Explain each new Tauri idea in the hand-over.
- Commits end with the `Co-Authored-By` line.

## Tauri ideas in this chunk

- **Detecting first launch.** Tauri has no "first run" event. An app keeps its own flag somewhere that survives restarts. Ours goes in `settings.json`, which the store plugin keeps in the app's data folder (`%APPDATA%\studio.wurks.stuckynotes`). Uninstalling usually leaves that folder, so a reinstall isn't a first run.
- **A window per job, with its own permissions.** The welcome window is a third kind of window, next to the Dashboard and the notes. Capabilities are matched by window label, so `welcome.json` grants it only what it needs: the database, the store, autostart, and destroying itself.
- **Rust decides, JS acts.** Rust reads the flag in `setup` (before any window exists) and opens the window. The page does the work that needs the database, then writes the flag back through the same store, so Rust sees it at the next launch.

## File map

| File                                  | What changes                                                             |
| ------------------------------------- | ------------------------------------------------------------------------ |
| `src/lib/settings.ts` (+ test)        | `welcomed: boolean`, default `false`                                     |
| `src/lib/welcome.ts` (+ test)         | `sampleNoteContent(keys)`: the checklist                                 |
| `src/lib/placement.ts` (+ test)       | `besideRect(anchor, screen)`: the sample note's window                   |
| `src-tauri/src/settings.rs`           | `welcomed(app)`                                                          |
| `src-tauri/src/app_windows.rs`        | `open_welcome`, the `show_welcome` command, `present`, `retint` for both |
| `src-tauri/src/lib.rs`                | Opens the welcome at launch if not welcomed; registers `show_welcome`    |
| `src-tauri/capabilities/welcome.json` | Permissions for the `welcome` window                                     |
| `src/routes/welcome/+page.svelte`     | The welcome window                                                       |
| `src/routes/dev/storage/+page.svelte` | "Show welcome again"                                                     |
| DESIGN.md, first-run ticket, roadmap  | What was built                                                           |

---

### Task 1: The flag, the checklist and where the note goes

**Files:**

- Modify: `src/lib/settings.ts`, `src/lib/settings.test.ts`
- Create: `src/lib/welcome.ts`, `src/lib/welcome.test.ts`
- Modify: `src/lib/placement.ts`, `src/lib/placement.test.ts`

**Interfaces:**

- Produces: `Settings.welcomed: boolean`, saved with `saveSetting('welcomed', true)`.
- Produces: `sampleNoteContent(keys: string[]): string`, checklist content in the stored format.
- Produces: `besideRect(anchor: Rect, screen: Screen): Rect`, in physical pixels.

- [ ] **Step 1: Write the failing tests**

`src/lib/settings.test.ts`, inside `describe('readSettings')`:

```ts
it('keeps welcomed only when it is a boolean', () => {
	expect(readSettings({}).welcomed).toBe(false);
	expect(readSettings({ welcomed: true }).welcomed).toBe(true);
	expect(readSettings({ welcomed: 'yes' }).welcomed).toBe(false);
});
```

`src/lib/welcome.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { parseRows, serializeRows } from './rows';
import { sampleNoteContent } from './welcome';

describe('sampleNoteContent', () => {
	const content = sampleNoteContent(['Ctrl', 'Alt', 'N']);
	const rows = parseRows(content, 'checklist');

	it('names the hotkey you have', () => {
		expect(rows[0].text).toContain('Ctrl + Alt + N');
		expect(sampleNoteContent(['Ctrl', 'Shift', 'J'])).toContain('Ctrl + Shift + J');
	});

	it('is a checklist with nothing ticked and one sub-task', () => {
		expect(rows.length).toBeGreaterThan(4);
		expect(rows.every((row) => !row.done)).toBe(true);
		expect(rows.filter((row) => row.indent === 1)).toHaveLength(1);
	});

	it('survives the editor saving it back', () => {
		expect(serializeRows(rows, 'checklist')).toBe(content);
	});
});
```

`src/lib/placement.test.ts`: add `besideRect` to the import, then:

```ts
describe('besideRect', () => {
	// The welcome window, centred on the primary monitor.
	const welcome = { x: 740, y: 280, width: 440, height: 480 };

	it('goes 16px to the right, level with the top', () => {
		expect(besideRect(welcome, primary)).toEqual({ x: 1196, y: 280, width: 276, height: 276 });
	});

	it('goes to the left when the right has no room', () => {
		const nearRight = { ...welcome, x: 1500 };
		expect(besideRect(nearRight, primary).x).toBe(1500 - 16 - 276);
	});

	it('scales with the monitor', () => {
		const hiDpi: Screen = { workArea: { x: 0, y: 0, width: 2880, height: 1560 }, scale: 1.5 };
		const rect = besideRect({ x: 1110, y: 420, width: 660, height: 720 }, hiDpi);
		expect(rect).toEqual({ x: 1110 + 660 + 24, y: 420, width: 414, height: 414 });
	});

	it('stays on the screen when neither side has room', () => {
		const wide = { x: 0, y: 0, width: 1920, height: 480 };
		expect(besideRect(wide, primary).x).toBe(0);
	});
});
```

- [ ] **Step 2: Run them and see them fail**

Run: `bun run test`
Expected: FAIL. `welcomed` is undefined, `./welcome` doesn't exist, `besideRect` isn't exported.

- [ ] **Step 3: Write the code**

`src/lib/settings.ts`: add to `Settings`, after `hotkey`:

```ts
/** Set once the welcome window has made its sample note (src/routes/welcome). */
welcomed: boolean;
```

Add `welcomed: false` to `DEFAULT_SETTINGS`, and this line to `readSettings`:

```ts
welcomed: raw.welcomed === true;
```

`src/lib/welcome.ts`:

```ts
// The sample note the welcome window puts on the desktop: a checklist of
// things to try, in the stored format (src/lib/rows.ts).

/** keys: the new-note hotkey as Kbd shows it, such as ['Ctrl', 'Alt', 'N']. */
export function sampleNoteContent(keys: string[]): string {
	return [
		`- [ ] Make a new note anywhere with ${keys.join(' + ')}`,
		'- [ ] Drag me by my top strip',
		'- [ ] Hover over me to see my buttons',
		'- [ ] Pin me on top of other windows',
		'- [ ] Give me another colour',
		'- [ ] Tick tasks off as you go',
		'  - [ ] Press Tab to tuck a task under the one above',
		'- [ ] Click the tray icon to see every note in the Dashboard'
	].join('\n');
}
```

`src/lib/placement.ts`: after `newNoteRect`:

```ts
// The space between the welcome window and the sample note, in logical pixels.
const GAP = 16;

/** The sample note's window: beside the welcome window, right if it fits, else left, level with its top. */
export function besideRect(anchor: Rect, screen: Screen): Rect {
	const s = screen.scale;
	const size = Math.round(NEW_WINDOW * s);
	const gap = Math.round(GAP * s);
	const area = screen.workArea;
	const right = anchor.x + anchor.width + gap;
	const x = right + size <= area.x + area.width ? right : anchor.x - gap - size;
	return clampInto({ x, y: anchor.y, width: size, height: size }, area);
}
```

- [ ] **Step 4: Run them and see them pass**

Run: `bun run test`
Expected: PASS, 129 tests before plus the new ones.

- [ ] **Step 5: Checks and commit**

Run the JS checks from Global constraints, then:

```bash
git add src/lib/settings.ts src/lib/settings.test.ts src/lib/welcome.ts src/lib/welcome.test.ts src/lib/placement.ts src/lib/placement.test.ts
git commit -m "First run: the welcomed flag, the sample checklist, and where it goes"
```

---

### Task 2: Rust opens the welcome window on first launch

**Files:**

- Modify: `src-tauri/src/settings.rs`, `src-tauri/src/app_windows.rs`, `src-tauri/src/lib.rs`
- Create: `src-tauri/capabilities/welcome.json`

**Interfaces:**

- Consumes: the `welcomed` key in `settings.json` (Task 1).
- Produces: a window labelled `welcome` at the route `/welcome`. The `show_welcome` command opens it (for the dev page).
- Changes: `app_windows::retint_main` becomes `app_windows::retint`, and `settings::set_theme` calls the new name.

- [ ] **Step 1: The flag in Rust**

`src-tauri/src/settings.rs`, after `get`:

```rust
/// True once the welcome window has made its sample note (src/routes/welcome).
pub fn welcomed<R: Runtime>(app: &AppHandle<R>) -> bool {
  get(app, "welcomed")
    .and_then(|value| value.as_bool())
    .unwrap_or(false)
}
```

- [ ] **Step 2: The welcome window**

`src-tauri/src/app_windows.rs`:

1. Imports: `WebviewWindow` is now used on every platform, so move it out of the `#[cfg(windows)]` line:

```rust
use tauri::{AppHandle, Emitter, Manager, State, WebviewUrl, WebviewWindow, WebviewWindowBuilder};
#[cfg(windows)]
use tauri::{Theme, WindowEvent};
```

2. In `open_main`, replace everything after the `let window = match built { ... };` block with one call:

```rust
    present(&window);
```

3. Add:

```rust
/// The windows with a native frame, whose title bars are tinted.
const FRAMED: [&str; 2] = ["main", "welcome"];

/// Opens the welcome window (src/routes/welcome) at the first launch. The
/// page makes the sample note beside it and sets "welcomed".
pub fn open_welcome(app: &AppHandle) {
  if let Some(window) = app.get_webview_window("welcome") {
    let _ = window.set_focus();
    return;
  }
  let app = app.clone();
  // Called from setup, which runs on the main thread, so build it on the
  // background runtime like the Dashboard.
  tauri::async_runtime::spawn(async move {
    let built = WebviewWindowBuilder::new(&app, "welcome", WebviewUrl::App("welcome".into()))
      .title("Welcome to Stucky Notes")
      .inner_size(440.0, 480.0)
      .resizable(false)
      .maximizable(false)
      .center()
      .visible(false)
      .build();
    match built {
      Ok(window) => present(&window),
      Err(error) => log::warn!("Couldn't open the welcome window: {error}"),
    }
  });
}

/// The dev storage page's "Show welcome again".
#[tauri::command]
pub fn show_welcome(app: AppHandle) {
  open_welcome(&app);
}

/// Shows a framed window that was built hidden: tints its title bar first, so
/// it never flashes the default, and re-tints it when Windows switches theme.
fn present(window: &WebviewWindow) {
  #[cfg(windows)]
  {
    tint(window);
    let watched = window.clone();
    window.on_window_event(move |event| {
      if let WindowEvent::ThemeChanged(_) = event {
        tint(&watched);
      }
    });
  }
  let _ = window.show();
  let _ = window.set_focus();
}
```

4. Rename `retint_main` to `retint`, and tint every framed window that's open:

```rust
/// Settings changed the theme: tint the framed windows' title bars to match.
pub fn retint(app: &AppHandle) {
  #[cfg(windows)]
  for label in FRAMED {
    if let Some(window) = app.get_webview_window(label) {
      tint(&window);
    }
  }
  #[cfg(not(windows))]
  let _ = app;
}
```

5. In `src-tauri/src/settings.rs`'s `set_theme`, change `crate::app_windows::retint_main(&app);` to `crate::app_windows::retint(&app);`.

- [ ] **Step 3: Open it at launch**

`src-tauri/src/lib.rs`, in `setup`, after `app_windows::run_chore(app.handle(), "restore");`:

```rust
      // The first launch: say hello, with a sample note.
      if !settings::welcomed(app.handle()) {
        app_windows::open_welcome(app.handle());
      }
```

Add `app_windows::show_welcome` to `generate_handler!`, after `app_windows::take_view`.

- [ ] **Step 4: Its permissions**

`src-tauri/capabilities/welcome.json`:

```json
{
	"$schema": "../gen/schemas/desktop-schema.json",
	"identifier": "welcome",
	"description": "Permissions for the first-run welcome window",
	"windows": ["welcome"],
	"permissions": [
		"core:default",
		"sql:default",
		"sql:allow-execute",
		"store:default",
		"autostart:allow-enable",
		"autostart:allow-disable",
		"autostart:allow-is-enabled",
		"core:window:allow-destroy"
	]
}
```

`tauri.conf.json` doesn't list capabilities, so Tauri picks up every file in `capabilities/`.

- [ ] **Step 5: Checks and commit**

Run: `cargo clippy --all-targets -- -D warnings`, `cargo fmt`, `cargo test` (in `src-tauri`, PowerShell, after the PATH refresh).
Expected: clean, 4 tests pass. The window opens on a blank page until Task 3.

```bash
git add src-tauri
git commit -m "First run: Rust opens a welcome window until the welcomed flag is set"
```

---

### Task 3: The welcome page

**Files:**

- Create: `src/routes/welcome/+page.svelte`

**Interfaces:**

- Consumes: `loadSettings`, `saveSetting('welcomed', true)`, `sampleNoteContent`, `besideRect`, `keysOf`, `createNote`, `openNoteWindow`, `toScreen`, `announceChange`, and `Button`, `Kbd`, `Switch`.

- [ ] **Step 1: Write the page**

```svelte
<script lang="ts">
	import { onMount } from 'svelte';
	import { currentMonitor, getCurrentWindow } from '@tauri-apps/api/window';
	import { disable, enable, isEnabled } from '@tauri-apps/plugin-autostart';
	import { db } from '#lib/db.ts';
	import { keysOf } from '#lib/hotkey.ts';
	import { openNoteWindow, toScreen } from '#lib/note-window.ts';
	import { createNote, type NoteChanges } from '#lib/notes.ts';
	import { besideRect } from '#lib/placement.ts';
	import { loadSettings, saveSetting, type Settings } from '#lib/settings.ts';
	import { announceChange } from '#lib/sync.ts';
	import { sampleNoteContent } from '#lib/welcome.ts';
	import Button from '#lib/ui/Button.svelte';
	import Kbd from '#lib/ui/Kbd.svelte';
	import Switch from '#lib/ui/Switch.svelte';

	// Rust opens this window at the first launch (src-tauri/src/app_windows.rs).
	const appWindow = getCurrentWindow();

	let keys: string[] = $state([]);
	let startWithWindows: boolean | null = $state(null);

	// The sample note goes beside this window, on its monitor, in the colour
	// and layer Settings picked for new notes.
	async function addSampleNote(settings: Settings) {
		const init: NoteChanges = {
			kind: 'checklist',
			content: sampleNoteContent(keysOf(settings.hotkey)),
			color: settings.defaultColor,
			layer: settings.defaultLayer
		};
		const monitor = await currentMonitor();
		if (monitor) {
			const { x, y } = await appWindow.outerPosition();
			const { width, height } = await appWindow.outerSize();
			const screen = toScreen(monitor);
			const rect = besideRect({ x, y, width, height }, screen);
			Object.assign(init, { ...rect, scale: screen.scale, homeX: rect.x, homeY: rect.y });
		}
		const note = await createNote(db, init);
		await announceChange(note.id);
		await openNoteWindow(note.id);
	}

	async function changeStartWithWindows(on: boolean) {
		startWithWindows = on;
		try {
			await (on ? enable() : disable());
		} finally {
			startWithWindows = await isEnabled();
		}
	}

	onMount(() => {
		void isEnabled().then((on) => (startWithWindows = on));
		void (async () => {
			const settings = await loadSettings();
			keys = keysOf(settings.hotkey);
			// Already welcomed: the dev page reopened it, or the page reloaded.
			if (settings.welcomed) return;
			try {
				await addSampleNote(settings);
			} finally {
				// Even if the note failed, don't greet again at every launch.
				await saveSetting('welcomed', true);
			}
		})();
	});
</script>

<!-- DESIGN.md Welcome window: a centred column, the hotkey as kbd keys, the
     start-on-boot opt-in as a switch, and one primary button. -->
<main
	class="flex h-screen flex-col items-center justify-center gap-7 bg-canvas px-10 text-center text-ink">
	<h1 class="type-display-md">Welcome to Stucky Notes</h1>

	<div class="space-y-3 type-body text-ink-muted">
		<p class="flex items-center justify-center gap-1.5">
			Make a note anywhere with
			{#if keys.length > 0}<Kbd {keys} />{/if}
		</p>
		<p>
			Notes stay on your desktop. Click the tray icon for the Dashboard, where every note is listed.
		</p>
		<p>The note beside this window has a few things to try.</p>
	</div>

	<div class="flex items-center gap-3">
		<span class="type-body-strong">Start Stucky Notes when Windows starts</span>
		<Switch
			label="Start Stucky Notes when Windows starts"
			checked={startWithWindows ?? false}
			disabled={startWithWindows === null}
			onchange={(on: boolean) => void changeStartWithWindows(on)} />
	</div>

	<Button variant="primary" size="lg" onclick={() => void appWindow.destroy()}>Get started</Button>
</main>
```

Watch for: if `NoteChanges` doesn't allow `Object.assign` cleanly under eslint, build `init` with a spread in an `if`/`else` instead. If `size="lg"` looks too big next to the 13px text, use the default size.

- [ ] **Step 2: Autofixer and checks**

Run: `npx @sveltejs/mcp svelte-autofixer "src/routes/welcome/+page.svelte"`, then the JS checks.
Expected: no issues.

- [ ] **Step 3: Try it**

The dev app reads the same `settings.json` as the installed app. Until Task 4 adds the dev button, test the first launch by closing the dev app, deleting the `"welcomed"` line from `%APPDATA%\studio.wurks.stuckynotes\settings.json`, and running `bun tauri dev`.
Expected: the welcome window opens centred, tinted to the theme, and a yellow checklist note appears to its right.

- [ ] **Step 4: Commit**

```bash
git add src/routes/welcome
git commit -m "First run: the welcome window, with the hotkey, start with Windows and a sample note"
```

---

### Task 4: Show the welcome again, from the dev page

**Files:**

- Modify: `src/routes/dev/storage/+page.svelte`

- [ ] **Step 1: Add the button**

Imports: `import { invoke } from '@tauri-apps/api/core';` and `import { saveSetting } from '#lib/settings.ts';`.

Next to the "New note" button in the header (wrap both in `<div class="flex gap-2">`):

```svelte
<Button
	onclick={() =>
		void run(async () => {
			await saveSetting('welcomed', false);
			await invoke('show_welcome');
		})}>
	Show welcome again
</Button>
```

- [ ] **Step 2: Autofixer, checks and commit**

```bash
git add src/routes/dev/storage/+page.svelte
git commit -m "Dev storage page: show the welcome again"
```

---

### Task 5: Docs and the manual checklist

**Files:**

- Modify: `DESIGN.md` (Welcome window line), `docs/wayfinder/tickets/first-run.md`, `docs/superpowers/plans/2026-11-27-phase-1-roadmap.md` (row 9).

- [ ] **Step 1: Manual checklist in `bun tauri dev`**

1. First launch (flag cleared): the welcome opens centred with the title bar tinted, and the sample note sits 16px to its right, level with its top.
2. The welcome shows your current hotkey. Change it in Settings, show the welcome again: the new keys appear, and the new sample note says them.
3. The switch starts off. Turning it on adds the app to Windows' startup apps (Task Manager, Startup apps); off removes it. Settings' Start with Windows agrees.
4. Get started closes the welcome. The sample note stays. The app keeps running in the tray.
5. Quit and launch again: no welcome, the sample note reopens where it was.
6. Closing the welcome with its × instead of Get started behaves the same.
7. Switch the theme (Settings, or Windows) while the welcome is open: its title bar follows.
8. The sample note: ticking, Tab for a sub-task, and editing all save. The Dashboard lists it, first line "Make a new note anywhere with Ctrl + Alt + N".
9. Move the welcome near the right edge, show it again: the note goes to the left.

- [ ] **Step 2: Docs**

- DESIGN.md, Welcome window line: add the size (440 × 480, not resizable, native frame tinted like the Dashboard), the "Get started" button, and that the sample note opens 16px beside it.
- First-run ticket: a "Built (chunk 9, date)" section with what shipped.
- Roadmap row 9: **Done.**

- [ ] **Step 3: Commit**

```bash
git add DESIGN.md docs
git commit -m "Chunk 9 done; record the welcome window and the sample note"
```
