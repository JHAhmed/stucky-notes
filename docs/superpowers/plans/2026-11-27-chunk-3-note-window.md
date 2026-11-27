# Chunk 3: Note Window Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A note opens from Rust as its own frameless, transparent window. You can drag it by its header and resize it from its edges, and it remembers where it was. Its pin switches it between staying on the desktop and staying on top. It stays out of the taskbar and Alt+Tab, and drops to low memory while it isn't focused.

**Architecture:**

- **Rust owns the window, the page owns the note.** A Rust command `open_note(id)` builds a hidden, frameless window labelled `note-<id>` that loads the route `/note/<id>`. Rust never touches the database. The page reads its row with the existing `notes` module, moves and sizes its own window to the saved rect, then calls the Rust command `set_note_layer`, which applies the layer and shows the window.
- **Win32 extras live in one small Rust file.** Tauri doesn't offer "hide from Alt+Tab" or WebView2's memory level. `src-tauri/src/win32.rs` reaches past Tauri for both: a window style flag for the first, a COM call for the second.
- **Geometry saves from the page.** The page listens for its window's move and resize events and saves the rect 400 ms after the last one, through `updateNote`. (docs/research/monitors-dpi.md suggested saving from Rust; doing it in the page reuses the tested module. The cost is losing the last 400 ms of a drag if Windows shuts down mid-move.)
- **The window is the note plus an 8px transparent margin.** The margin holds the note's CSS shadow and Windows' resize strip. The paper itself is a rounded `<article>` inside it.

**Tech Stack:** Tauri 2.12 (`WebviewWindowBuilder`, window events, commands), the `windows` 0.62 and `webview2-com` 0.39 crates, `@tauri-apps/api` 2.12 (`window`, `core`), Svelte 5, Tailwind v4, Vitest.

**Spec:**

- Decisions in [docs/wayfinder/map.md](../../wayfinder/map.md): [Window layer modes per note](../../wayfinder/tickets/window-layers.md), [Hide notes from Alt+Tab?](../../wayfinder/tickets/hide-from-alt-tab.md), [Commit to one webview per note?](../../wayfinder/tickets/one-webview-per-note.md), [Closing, hiding, collapsing and deleting a note](../../wayfinder/tickets/note-lifecycle.md), [Behaviour details before the build plan](../../wayfinder/tickets/behaviour-details.md) (size).
- Research: [frameless-windows.md](../../research/frameless-windows.md) (window options, drag regions, the layer-flag order, `WS_EX_TOOLWINDOW`, async window creation), [webview2-memory.md](../../research/webview2-memory.md) §3.4 (memory level), [multi-window.md](../../research/multi-window.md) §1 (capabilities for `note-*`).
- Look: [DESIGN.md](../../../DESIGN.md) "Note windows" (paper, edge and shadow, header, header buttons) and "Responsive behaviour" (minimum size).
- The RAM spike's memory-level code: branch `spike/webview-ram`, `src-tauri/src/lib.rs`, `set_low_memory`.

## Global Constraints

- New notes are **260 × 260**; a note can't shrink below **200 × 160** (DESIGN.md; settled on 2026-11-27, replacing round 4's 180 × 120). Both are the visible paper in logical pixels. The window adds an **8px** margin on every side, so it is 276 × 276 by default and at least 216 × 176.
- Window labels are `note-<id>` and the route is `/note/<id>`. The capability matches `note-*`; a label that doesn't match gets no IPC at all.
- Build windows only inside **`async`** commands. `WebviewWindowBuilder::build` deadlocks in a sync command on Windows.
- Switching layers always **clears the old flag before setting the new one**, inside one Rust command. Never two separate `invoke`s.
- `webview2-com` and `windows` must be the versions Tauri already uses: 0.39 and 0.62 (check `src-tauri/Cargo.lock`). Pin Tauri to `~2.12.7` so `cargo update` can't move it to a minor that changes them.
- Don't enable Tauri's `unstable` Cargo feature (breaks undecorated resizing and Alt+Tab focus on Windows).
- Rust and Cargo commands run in PowerShell, after `$env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')`. In the Bash tool, `cargo` is not on PATH.
- Imports from `src/lib` in routes use `#lib/<file>.ts`; files inside `src/lib` import each other relatively (`./notes`). Svelte components get `svelte-autofixer` before commit.
- `bun run lint >/dev/null 2>&1 && echo LINT OK`. Don't pipe lint through `tail`, which hides its exit code.
- Every commit message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Out of this chunk

- Reopening visible notes at launch, the tray, the hotkey, new-note placement at the cursor, monitor rescue and the home rect: chunk 5. Until then, notes open from `/dev/storage`.
- The editor, the kind toggle, the colour button and `note:changed` sync between windows: chunk 4. The body shows `content` read-only.
- Moving or resizing a note bumps `updated_at`, like any other change. Revisit in chunk 7 if the Dashboard's time column should only reflect text edits.

## File Structure

| File                                                            | Responsibility                                                                            |
| --------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `src/lib/note-window.ts` (create)                               | Pure helpers (`savedPlacement`, `otherLayer`, `debounce`) and the three `invoke` wrappers |
| `src/lib/note-window.test.ts` (create)                          | Tests for the pure helpers                                                                |
| `src-tauri/Cargo.toml` (modify)                                 | Pin Tauri; add `windows` and `webview2-com` for Windows                                   |
| `src-tauri/src/win32.rs` (create)                               | `hide_from_alt_tab`, `set_low_memory`: the two Win32 reaches                              |
| `src-tauri/src/notes.rs` (create)                               | Commands `open_note`, `close_note`, `set_note_layer`; the window recipe                   |
| `src-tauri/src/lib.rs` (modify)                                 | Declare the modules, register the commands                                                |
| `src-tauri/capabilities/notes.json` (create)                    | What note windows may call                                                                |
| `src/lib/ui/NoteHeaderButton.svelte` (create)                   | DESIGN.md `note-header-button`                                                            |
| `src/routes/note/[id]/+page.svelte` (create)                    | The note window: paper, header, placement, saving, pin, hide                              |
| `src/routes/dev/storage/+page.svelte` (modify)                  | Show/hide open and close windows; "Open window" button; refresh on focus                  |
| `docs/superpowers/plans/2026-11-27-phase-1-roadmap.md` (modify) | Mark chunk 3 done, record the lag check                                                   |

---

### Task 1: Note-window helpers

**Tauri concept:** `invoke(name, args)` from `@tauri-apps/api/core` calls a Rust command by name and returns a promise. Argument names are camelCase in JS and snake_case in Rust; Tauri converts them. Wrapping each call in a named function keeps the command names in one place.

**Files:**

- Create: `src/lib/note-window.ts`
- Test: `src/lib/note-window.test.ts`

**Interfaces:**

- Consumes: `Note`, `NoteLayer` from `src/lib/notes.ts`.
- Produces:
  - `type Placement = { x: number; y: number; width: number; height: number }`
  - `savedPlacement(note: Note): Placement | null`
  - `otherLayer(layer: NoteLayer): NoteLayer`
  - `debounce(fn: () => void, ms: number): () => void`
  - `openNoteWindow(id: string): Promise<void>` → Rust `open_note`
  - `closeNoteWindow(id: string): Promise<void>` → Rust `close_note`
  - `setNoteLayer(layer: NoteLayer): Promise<void>` → Rust `set_note_layer` (acts on the calling window)

- [ ] **Step 1: Write the failing tests**

`src/lib/note-window.test.ts`:

```ts
import { afterEach, describe, expect, it, vi } from 'vitest';
import { debounce, otherLayer, savedPlacement } from './note-window';
import type { Note } from './notes';

const note = (changes: Partial<Note> = {}): Note => ({
	id: 'n1',
	kind: 'text',
	content: '',
	color: 'yellow',
	layer: 'desktop',
	visible: true,
	x: null,
	y: null,
	width: null,
	height: null,
	scale: null,
	homeX: null,
	homeY: null,
	homeMonitor: null,
	createdAt: 0,
	updatedAt: 0,
	deletedAt: null,
	...changes
});

describe('savedPlacement', () => {
	it('is null for a note that was never placed', () => {
		expect(savedPlacement(note())).toBeNull();
	});

	it('is null when any part of the rect is missing', () => {
		expect(savedPlacement(note({ x: 10, y: 20, width: 300 }))).toBeNull();
	});

	it('returns the saved rect', () => {
		expect(savedPlacement(note({ x: -5, y: 20, width: 300, height: 280 }))).toEqual({
			x: -5,
			y: 20,
			width: 300,
			height: 280
		});
	});
});

describe('otherLayer', () => {
	it('swaps desktop and top', () => {
		expect(otherLayer('desktop')).toBe('top');
		expect(otherLayer('top')).toBe('desktop');
	});
});

describe('debounce', () => {
	afterEach(() => {
		vi.useRealTimers();
	});

	it('runs once, after the calls stop for the given time', () => {
		vi.useFakeTimers();
		const fn = vi.fn();
		const later = debounce(fn, 400);

		later();
		vi.advanceTimersByTime(300);
		later();
		vi.advanceTimersByTime(300);
		expect(fn).not.toHaveBeenCalled();

		vi.advanceTimersByTime(100);
		expect(fn).toHaveBeenCalledOnce();
	});
});
```

(`x: -5` is deliberate: a note on a monitor left of the main one has a negative x.)

- [ ] **Step 2: Run the tests to see them fail**

Run: `bun run test`
Expected: FAIL, `Failed to resolve import "./note-window"`.

- [ ] **Step 3: Write the module**

`src/lib/note-window.ts`:

```ts
import { invoke } from '@tauri-apps/api/core';
import type { Note, NoteLayer } from './notes';

/** A window rect in physical pixels. */
export type Placement = { x: number; y: number; width: number; height: number };

/** The note's saved rect, or null if it has never been placed. */
export function savedPlacement(note: Note): Placement | null {
	const { x, y, width, height } = note;
	if (x === null || y === null || width === null || height === null) return null;
	return { x, y, width, height };
}

export function otherLayer(layer: NoteLayer): NoteLayer {
	return layer === 'top' ? 'desktop' : 'top';
}

/** Wraps fn so it runs once, ms after the last call. */
export function debounce(fn: () => void, ms: number): () => void {
	let timer: ReturnType<typeof setTimeout> | undefined;
	return () => {
		clearTimeout(timer);
		timer = setTimeout(fn, ms);
	};
}

// The Rust commands in src-tauri/src/notes.rs.

export function openNoteWindow(id: string): Promise<void> {
	return invoke('open_note', { id });
}

export function closeNoteWindow(id: string): Promise<void> {
	return invoke('close_note', { id });
}

/** Applies the layer to the calling note window and shows it. */
export function setNoteLayer(layer: NoteLayer): Promise<void> {
	return invoke('set_note_layer', { layer });
}
```

- [ ] **Step 4: Run the tests to see them pass**

Run: `bun run test`
Expected: PASS, 19 tests (14 before plus 5 new).

- [ ] **Step 5: Check and commit**

```bash
bun run check
bun run lint >/dev/null 2>&1 && echo LINT OK
git add src/lib/note-window.ts src/lib/note-window.test.ts
git commit -m "Note-window helpers: saved rect, layer swap, debounce, command wrappers"
```

---

### Task 2: Rust opens, closes and layers note windows

**Tauri concepts:**

- **Commands:** a Rust function marked `#[tauri::command]` and listed in `generate_handler!` can be called from any window with `invoke`. Its parameters come from the JS arguments, except special types that Tauri fills in itself: `AppHandle` (the running app) and `WebviewWindow` (the window that called).
- **The window builder:** `WebviewWindowBuilder::new(app, label, url)` creates a window at runtime, like an entry in `tauri.conf.json` but from code. The label is the window's unique name, and `app.get_webview_window(label)` finds it again.
- **Capabilities:** a window can only call what a capability file grants it. Our new `notes.json` matches every `note-*` label, including windows created later. App commands like `open_note` are allowed for any window that matches a capability; plugin and core calls (dragging, SQL) need explicit permissions.
- **Reaching past Tauri:** `window.hwnd()` hands us the raw Windows handle, so we can call Win32 directly with the `windows` crate. `WS_EX_TOOLWINDOW` is the style that keeps a window out of Alt+Tab.

**Files:**

- Modify: `src-tauri/Cargo.toml`
- Create: `src-tauri/src/win32.rs`
- Create: `src-tauri/src/notes.rs`
- Modify: `src-tauri/src/lib.rs`
- Create: `src-tauri/capabilities/notes.json`

**Interfaces:**

- Produces (Rust commands, called through Task 1's wrappers):
  - `open_note(id: String)`, async: shows and focuses the note's window if it exists; otherwise builds it hidden at 276 × 276 logical, centred.
  - `close_note(id: String)`: destroys the note's window if it exists.
  - `set_note_layer(layer: String)` on the calling window: `"top"` or `"desktop"`; clears the old flag, sets the new one, shows the window, and pushes a desktop note back down after showing.
  - `win32::hide_from_alt_tab(window: &WebviewWindow) -> Result<(), Box<dyn std::error::Error>>`

- [ ] **Step 1: Add the dependencies**

In `src-tauri/Cargo.toml`, change the `tauri` line and add a Windows-only section at the end:

```toml
# ~ allows patch updates only: win32.rs calls WebView2 through crates that
# must stay at the versions this Tauri minor uses.
tauri = { version = "~2.12.7", features = [] }
```

```toml
# Raw Win32 and WebView2 access (src/win32.rs). Versions must match the ones
# Tauri already uses; see Cargo.lock.
[target.'cfg(windows)'.dependencies]
webview2-com = "0.39"
windows = { version = "0.62", features = ["Win32_Foundation", "Win32_UI_WindowsAndMessaging"] }
```

- [ ] **Step 2: Write `src-tauri/src/win32.rs`**

```rust
// Windows-only extras that Tauri doesn't wrap. Each reaches the raw window
// handle through Tauri and calls Win32 directly.

use tauri::WebviewWindow;
use windows::Win32::UI::WindowsAndMessaging::{
  GetWindowLongPtrW, SetWindowLongPtrW, SetWindowPos, GWL_EXSTYLE, SWP_FRAMECHANGED,
  SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE, SWP_NOZORDER, WS_EX_APPWINDOW, WS_EX_TOOLWINDOW,
};

/// Keeps the window out of Alt+Tab (and the taskbar). Tauri's skip_taskbar
/// only removes the taskbar button; Alt+Tab needs the "tool window" style.
pub fn hide_from_alt_tab(window: &WebviewWindow) -> Result<(), Box<dyn std::error::Error>> {
  let hwnd = window.hwnd()?;
  unsafe {
    let style = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
    let style = (style | WS_EX_TOOLWINDOW.0 as isize) & !(WS_EX_APPWINDOW.0 as isize);
    SetWindowLongPtrW(hwnd, GWL_EXSTYLE, style);
    // Windows caches styles; FRAMECHANGED makes it re-read them.
    SetWindowPos(
      hwnd,
      None,
      0,
      0,
      0,
      0,
      SWP_FRAMECHANGED | SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE,
    )?;
  }
  Ok(())
}
```

- [ ] **Step 3: Write `src-tauri/src/notes.rs`**

```rust
use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

// A note window is the note plus a transparent margin that holds its shadow
// and Windows' resize strip. Logical pixels. The note page pads by the same
// 8px (p-2).
const MARGIN: f64 = 8.0;
const NOTE_SIZE: (f64, f64) = (260.0, 260.0);
const NOTE_MIN_SIZE: (f64, f64) = (200.0, 160.0);

fn label(id: &str) -> String {
  format!("note-{id}")
}

/// Opens the note's window, or brings it forward if it's already open.
/// The window starts hidden: the note page moves it to its saved spot and
/// then shows it through set_note_layer.
// Async because building a window from a sync command deadlocks on Windows.
#[tauri::command]
pub async fn open_note(app: AppHandle, id: String) -> Result<(), String> {
  if let Some(window) = app.get_webview_window(&label(&id)) {
    window.show().map_err(|e| e.to_string())?;
    window.set_focus().map_err(|e| e.to_string())?;
    return Ok(());
  }

  let window = WebviewWindowBuilder::new(&app, label(&id), WebviewUrl::App(format!("note/{id}").into()))
    .title("Note")
    .inner_size(NOTE_SIZE.0 + 2.0 * MARGIN, NOTE_SIZE.1 + 2.0 * MARGIN)
    .min_inner_size(NOTE_MIN_SIZE.0 + 2.0 * MARGIN, NOTE_MIN_SIZE.1 + 2.0 * MARGIN)
    .center()
    .visible(false)
    // Frameless and see-through: the page draws the note itself.
    .decorations(false)
    .transparent(true)
    // No Windows shadow or border; the note's shadow is CSS.
    .shadow(false)
    // Avoids a white flash before the page paints.
    .no_redirection_bitmap(true)
    .skip_taskbar(true)
    // Stops a double-click on the header from maximizing the note.
    .maximizable(false)
    .build()
    .map_err(|e| e.to_string())?;

  #[cfg(windows)]
  crate::win32::hide_from_alt_tab(&window).map_err(|e| e.to_string())?;

  Ok(())
}

/// Destroys the note's window if it's open. Destroying (not hiding) frees
/// its memory.
#[tauri::command]
pub fn close_note(app: AppHandle, id: String) -> Result<(), String> {
  if let Some(window) = app.get_webview_window(&label(&id)) {
    window.destroy().map_err(|e| e.to_string())?;
  }
  Ok(())
}

/// Puts the calling note window on top of everything or on the desktop
/// under everything, then shows it.
#[tauri::command]
pub fn set_note_layer(window: WebviewWindow, layer: String) -> Result<(), String> {
  let on_top = match layer.as_str() {
    "top" => true,
    "desktop" => false,
    other => return Err(format!("unknown layer: {other}")),
  };
  // Tauri keeps "on top" and "on bottom" as two separate flags and never
  // clears one when you set the other, so clear the old one first.
  let result = if on_top {
    window
      .set_always_on_bottom(false)
      .and_then(|_| window.set_always_on_top(true))
  } else {
    window
      .set_always_on_top(false)
      .and_then(|_| window.set_always_on_bottom(true))
  };
  result.map_err(|e| e.to_string())?;

  window.show().map_err(|e| e.to_string())?;
  // Showing a window focuses it, which can lift a desktop note above other
  // apps until it loses focus. Push it down again.
  if !on_top {
    window.set_always_on_bottom(true).map_err(|e| e.to_string())?;
  }
  Ok(())
}
```

- [ ] **Step 4: Register the modules and commands in `src-tauri/src/lib.rs`**

At the top, after the `use` line:

```rust
mod notes;
#[cfg(windows)]
mod win32;
```

In `run()`, add the handler between the SQL plugin and `.setup(...)`:

```rust
    .invoke_handler(tauri::generate_handler![
      notes::open_note,
      notes::close_note,
      notes::set_note_layer
    ])
```

- [ ] **Step 5: Create `src-tauri/capabilities/notes.json`**

```json
{
	"$schema": "../gen/schemas/desktop-schema.json",
	"identifier": "notes",
	"description": "Permissions for note windows",
	"windows": ["note-*"],
	"permissions": [
		"core:default",
		"sql:default",
		"sql:allow-execute",
		"core:window:allow-start-dragging",
		"core:window:allow-set-position",
		"core:window:allow-set-size",
		"core:window:allow-destroy"
	]
}
```

(Dragging the header needs `start-dragging`. Restoring the saved rect needs `set-position` and `set-size`. The × button needs `destroy`. Reading position, size and scale and listening for events are in `core:default`. The main window needs nothing new: it only calls our own commands.)

- [ ] **Step 6: Check that it compiles**

In PowerShell, from `src-tauri`:

```powershell
cargo clippy --all-targets -- -D warnings
```

Expected: finishes with no warnings. If a `windows` function signature differs from Step 2 (for example `SetWindowPos`'s second argument), follow the compiler's message; the call's meaning doesn't change.

- [ ] **Step 7: Commit**

```bash
git add src-tauri/Cargo.toml src-tauri/Cargo.lock src-tauri/src src-tauri/capabilities/notes.json
git commit -m "Rust commands to open, close and layer note windows; hide notes from Alt+Tab"
```

---

### Task 3: The note window page

**Tauri concepts:**

- **The current window from JS:** `getCurrentWindow()` returns the window the page is running in. Its methods (`setPosition`, `outerPosition`, `destroy`, …) each need a permission, which is why Task 2's capability lists them.
- **Window events:** `onMoved`, `onResized` and `onFocusChanged` subscribe to the window's events from JS.
- **Physical vs logical pixels:** at 150% scaling, 100 logical pixels are 150 physical ones. We save physical pixels plus the scale, so a note lands on the exact pixel it was left at (docs/research/monitors-dpi.md).
- **Drag regions:** `data-tauri-drag-region="deep"` makes a press anywhere inside the header drag the window. Buttons inside it still click.

**Files:**

- Create: `src/lib/ui/NoteHeaderButton.svelte`
- Create: `src/routes/note/[id]/+page.svelte`
- Modify: `src/routes/dev/storage/+page.svelte`

**Interfaces:**

- Consumes: Task 1's `savedPlacement`, `otherLayer`, `debounce`, `setNoteLayer`, `openNoteWindow`, `closeNoteWindow`; `getNote`, `updateNote`, `trashNote` from `src/lib/notes.ts`; `db` from `src/lib/db.ts`.
- Produces: `NoteHeaderButton` with props `label: string` (aria-label and tooltip), `children` snippet, plus any button attribute.

- [ ] **Step 1: Write `src/lib/ui/NoteHeaderButton.svelte`**

```svelte
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';

	type Props = HTMLButtonAttributes & {
		// Required: it is both the screen-reader name and the tooltip.
		label: string;
		children: Snippet;
	};

	let { label, type = 'button', class: className, children, ...rest }: Props = $props();
</script>

<!-- DESIGN.md note-header-button: note ink at 55%, full ink plus an 8% ink
     fill on hover. -->
<button
	{type}
	aria-label={label}
	title={label}
	class={[
		'grid size-6 place-items-center rounded-sm text-note-ink/55',
		'transition duration-120 ease-out',
		'hover:bg-note-ink/8 hover:text-note-ink active:bg-note-ink/12',
		className
	]}
	{...rest}
>
	{@render children()}
</button>
```

- [ ] **Step 2: Write `src/routes/note/[id]/+page.svelte`**

```svelte
<script lang="ts">
	import { onMount } from 'svelte';
	import { getCurrentWindow, PhysicalPosition, PhysicalSize } from '@tauri-apps/api/window';
	import { db } from '#lib/db.ts';
	import { getNote, updateNote, type Note } from '#lib/notes.ts';
	import { debounce, otherLayer, savedPlacement, setNoteLayer } from '#lib/note-window.ts';
	import NoteHeaderButton from '#lib/ui/NoteHeaderButton.svelte';
	import PinIcon from '~icons/mage/pin';
	import PinFillIcon from '~icons/mage/pin-fill';
	import MultiplyIcon from '~icons/mage/multiply';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();

	const appWindow = getCurrentWindow();
	let note: Note | null = $state(null);
	let focused = $state(false);

	// Moves and resizes fire many events; save once the window settles.
	const saveGeometry = debounce(() => void saveRect(), 400);

	async function saveRect() {
		const position = await appWindow.outerPosition();
		const size = await appWindow.innerSize();
		const scale = await appWindow.scaleFactor();
		await updateNote(db, params.id, {
			x: position.x,
			y: position.y,
			width: size.width,
			height: size.height,
			scale
		});
	}

	// Rust opened this window hidden. Put it where it was, then show it.
	async function setUp() {
		note = await getNote(db, params.id);
		if (!note || !note.visible || note.deletedAt !== null) {
			await appWindow.destroy();
			return;
		}

		const placement = savedPlacement(note);
		if (placement) {
			await appWindow.setPosition(new PhysicalPosition(placement.x, placement.y));
			await appWindow.setSize(new PhysicalSize(placement.width, placement.height));
		}
		await setNoteLayer(note.layer);

		// These listeners live as long as the window, so they're never removed.
		await appWindow.onMoved(saveGeometry);
		await appWindow.onResized(saveGeometry);
		await appWindow.onFocusChanged(({ payload }) => {
			focused = payload;
		});
	}

	async function togglePin() {
		if (!note) return;
		const layer = otherLayer(note.layer);
		await setNoteLayer(layer);
		await updateNote(db, note.id, { layer });
		note.layer = layer;
	}

	// × hides the note: it stays in the Dashboard, and its window is destroyed
	// so it stops using memory.
	async function hide() {
		await updateNote(db, params.id, { visible: false });
		await appWindow.destroy();
	}

	onMount(() => {
		void setUp();
	});
</script>

<div class="group h-screen p-2">
	{#if note}
		<article
			class="flex h-full flex-col overflow-hidden rounded-md text-note-ink shadow-note"
			style:background="var(--paper-{note.color})"
		>
			<header
				data-tauri-drag-region="deep"
				class="flex h-8 shrink-0 items-center justify-end pr-1 pl-2.5"
			>
				<!-- DESIGN.md: the buttons fade in while the pointer is over the note
				     or the note has focus. The drag region always works. -->
				<div
					class={[
						'flex gap-0.5 transition-opacity duration-150',
						focused ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
					]}
				>
					<NoteHeaderButton
						label="Keep on top"
						aria-pressed={note.layer === 'top'}
						onclick={() => void togglePin()}
					>
						{#if note.layer === 'top'}
							<PinFillIcon class="size-4" />
						{:else}
							<PinIcon class="size-4" />
						{/if}
					</NoteHeaderButton>
					<NoteHeaderButton label="Hide" onclick={() => void hide()}>
						<MultiplyIcon class="size-4" />
					</NoteHeaderButton>
				</div>
			</header>
			<!-- Read-only until the editor arrives in chunk 4. -->
			<p class="flex-1 overflow-auto px-3.5 pt-1 pb-3.5 type-note-body whitespace-pre-wrap">
				{note.content}
			</p>
		</article>
	{/if}
</div>

<style>
	/* The window is transparent; only the paper should show. */
	:global(html),
	:global(body) {
		background: transparent;
	}
</style>
```

- [ ] **Step 3: Run the autofixer on both components**

```bash
npx -y @sveltejs/mcp svelte-autofixer ./src/lib/ui/NoteHeaderButton.svelte
npx -y @sveltejs/mcp svelte-autofixer "./src/routes/note/[id]/+page.svelte"
```

Expected: `issues: []` for both. Fix anything it reports.

- [ ] **Step 4: Open and close windows from `/dev/storage`**

In `src/routes/dev/storage/+page.svelte`:

Add to the imports:

```ts
import { closeNoteWindow, openNoteWindow } from '#lib/note-window.ts';
import ArrowUpRightIcon from '~icons/mage/arrow-up-right';
```

Add below `run`:

```ts
async function setVisible(note: Note, visible: boolean) {
	await updateNote(db, note.id, { visible });
	await (visible ? openNoteWindow(note.id) : closeNoteWindow(note.id));
}

async function moveToTrash(note: Note) {
	await closeNoteWindow(note.id);
	await trashNote(db, note.id);
}
```

Add after `</script>`, so the lists re-read when you come back from a note (a note that hid itself changes `visible`):

```svelte
<svelte:window onfocus={() => void run()} />
```

Replace the show/hide and trash buttons in the notes list with:

```svelte
{#if note.visible}
	<IconButton label="Open window" onclick={() => void run(() => openNoteWindow(note.id))}>
		<ArrowUpRightIcon class="size-4" />
	</IconButton>
{/if}
<IconButton
	label={note.visible ? 'Hide' : 'Show'}
	onclick={() => void run(() => setVisible(note, !note.visible))}
>
	{#if note.visible}<EyeIcon class="size-4" />{:else}<EyeOffIcon class="size-4" />{/if}
</IconButton>
<IconButton label="Move to Trash" onclick={() => void run(() => moveToTrash(note))}>
	<TrashIcon class="size-4" />
</IconButton>
```

("Open window" exists because notes don't reopen at launch until chunk 5.)

Run the autofixer on it too:

```bash
npx -y @sveltejs/mcp svelte-autofixer ./src/routes/dev/storage/+page.svelte
```

- [ ] **Step 5: Check**

```bash
bun run check
bun run lint >/dev/null 2>&1 && echo LINT OK
bun run test
```

Expected: 0 errors, `LINT OK`, 19 tests pass.

- [ ] **Step 6: Run the window checklist in `bun tauri dev`**

Open `/dev/storage` from the main window and make two or three notes. For each line, note pass or fail:

1. **Open window** on a note: a 260 × 260 paper note appears centred, rounded, with a soft shadow, no title bar, no white flash.
2. It has no taskbar button and doesn't appear in Alt+Tab.
3. Dragging the header moves it. Dragging the body does nothing. Double-clicking the header does nothing. The buttons click without dragging.
4. Dragging any edge or corner resizes it. It stops at 200 × 160 of paper. Check that the resize strip doesn't eat into the paper.
5. The header buttons are hidden until you hover the note, and stay visible while it's focused.
6. A new note sits on the desktop: click another app's window over it, and the note stays behind. Click the note: it takes focus but doesn't jump in front of other apps.
7. Pin it: the pin fills and the note now stays above other apps. Unpin: back under. Toggle several times; it never gets stuck.
8. Move and resize a note, wait half a second, press ×. The row's eye in `/dev/storage` shows hidden. **Show** it: same place, same size, same layer.
9. Quit and restart `bun tauri dev`, then **Open window**: same place and size.
10. Switch Windows to dark mode: the paper turns dark.
11. If a second monitor or a 150% display is available: a note moved there reopens on the same spot.

Fix any failure before committing. Write the results down for Task 5.

- [ ] **Step 7: Commit**

```bash
git add src/lib/ui/NoteHeaderButton.svelte src/routes/note src/routes/dev/storage/+page.svelte
git commit -m "The note window: paper, header with pin and hide, saved position and size"
```

---

### Task 4: Low memory while unfocused, and the lag check

**Tauri concepts:**

- **Window events in Rust:** `window.on_window_event(closure)` runs the closure for every event on that window. `WindowEvent::Focused(bool)` fires when the window gains or loses focus.
- **The raw webview:** `with_webview` hands us WebView2's own objects. WebView2 has a setting Tauri doesn't wrap, `MemoryUsageTargetLevel`. "Low" asks it to trim a note's memory while you aren't using it. We set Low on blur and Normal on focus. The RAM spike measured this: Task Manager's memory for idle notes drops to almost nothing.

**Files:**

- Modify: `src-tauri/src/win32.rs`
- Modify: `src-tauri/src/notes.rs`

**Interfaces:**

- Produces: `win32::set_low_memory(window: &WebviewWindow, low: bool)`; never fails loudly (an old WebView2 runtime just keeps Normal).

- [ ] **Step 1: Add `set_low_memory` to `src-tauri/src/win32.rs`**

```rust
/// Asks WebView2 to keep this window's memory low (true) or normal (false).
/// Tauri doesn't wrap this setting, so we reach the raw WebView2 object.
pub fn set_low_memory(window: &WebviewWindow, low: bool) {
  use webview2_com::Microsoft::Web::WebView2::Win32::{
    ICoreWebView2_19, COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW,
    COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL,
  };
  use windows::core::Interface;

  let level = if low {
    COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW
  } else {
    COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL
  };
  let _ = window.with_webview(move |webview| unsafe {
    let result = webview
      .controller()
      .CoreWebView2()
      .and_then(|core| core.cast::<ICoreWebView2_19>())
      .and_then(|core| core.SetMemoryUsageTargetLevel(level));
    if let Err(error) = result {
      log::warn!("couldn't set the WebView2 memory level: {error}");
    }
  });
}
```

- [ ] **Step 2: Switch the level on focus changes in `open_note`**

In `src-tauri/src/notes.rs`, add `WindowEvent` to the `tauri` import:

```rust
use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder, WindowEvent};
```

Replace the `#[cfg(windows)]` line after `.build()` with:

```rust
  #[cfg(windows)]
  {
    crate::win32::hide_from_alt_tab(&window).map_err(|e| e.to_string())?;

    // Low memory while unfocused, normal while you're using the note.
    let watched = window.clone();
    window.on_window_event(move |event| {
      if let WindowEvent::Focused(focused) = event {
        crate::win32::set_low_memory(&watched, !focused);
      }
    });
  }
```

- [ ] **Step 3: Check that it compiles**

In PowerShell, from `src-tauri`:

```powershell
cargo clippy --all-targets -- -D warnings
```

Expected: no warnings.

- [ ] **Step 4: Measure and run the lag check in `bun tauri dev`**

1. Open five notes. Click each once, then click the main window so none is focused.
2. In Task Manager (Details tab, or the app group in Processes), watch the WebView2 processes for about 30 s. Expected: memory in use drops well below the ~19 MB per note the spike measured at Normal.
3. **Lag check:** leave the notes unfocused for at least 2 minutes. Then hover one note and click its pin. Does the header fade in, and does the pin respond without a noticeable pause? Repeat on two more notes.
4. If it lags noticeably, don't fix it in this chunk: write it down for Task 5. The ticket's fallback is keeping the few most recently used notes at Normal. The typing half of the lag check repeats in chunk 4, once there is an editor.

- [ ] **Step 5: Commit**

```bash
git add src-tauri/src/win32.rs src-tauri/src/notes.rs
git commit -m "Note windows drop to WebView2's low memory level while unfocused"
```

---

### Task 5: Record the results

**Files:**

- Modify: `docs/superpowers/plans/2026-11-27-phase-1-roadmap.md`
- Modify: `docs/wayfinder/tickets/one-webview-per-note.md`
- Modify: `docs/research/frameless-windows.md`

- [ ] **Step 1: Mark chunk 3 done in the roadmap**

In the Chunks table, start the "Done when" cell of row 3 with `**Done.**`, as rows 0 to 2 do.

- [ ] **Step 2: Record the lag check in the ticket**

At the end of the Resolution in `docs/wayfinder/tickets/one-webview-per-note.md`, add one line with the date and the result from Task 4 Step 3 and Step 4, for example: `- Lag check, 2026-11-27, chunk 3: <result>. Typing is rechecked in chunk 4.`

- [ ] **Step 3: Answer the research's open questions**

Under "Open questions to settle by experiment" at the end of `docs/research/frameless-windows.md`, add a short "Answered in chunk 3 (date)" list with what Task 3 Step 6 showed for questions 1 to 4 (flicker on click, resize-strip width, `WS_EX_TOOLWINDOW` side effects, `noRedirectionBitmap` with the layers). Question 5 was answered by the RAM spike.

- [ ] **Step 4: Format and commit**

```bash
bunx prettier --write docs/superpowers/plans/2026-11-27-phase-1-roadmap.md docs/wayfinder/tickets/one-webview-per-note.md docs/research/frameless-windows.md
git add docs
git commit -m "Chunk 3 done; record the lag check and the frameless-window answers"
```
