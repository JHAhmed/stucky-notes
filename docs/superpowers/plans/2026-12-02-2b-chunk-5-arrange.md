# 2B chunk 5: Arrange and snap, implementation plan

> Built step by step in-session, one task at a time. Each change gets a test that fails first, where the code can be tested. Steps use checkboxes (`- [ ]`) for tracking.

**Goal:** notes line up with each other and the screen's edges as you drag them, and "Tidy notes" in the tray stacks every shown note into columns from the top right.

- While you drag a note, its paper snaps to another note's edge (side by side, 8px apart, or edges aligned) or 8px in from the screen's edge, once it comes within 10px. Anywhere else it moves freely.
- Hold Alt while dragging and nothing snaps.
- "Tidy notes" in the tray: on each screen, the shown notes stack down the right side, top to bottom, 8px apart, wrapping into a new column to the left. Each keeps its size. Where it lands becomes its home.

**Spec:** [the Phase 2 roadmap](2026-12-01-phase-2-roadmap.md), 2B chunk 5. Backlog row R-11 in [docs/backlog.md](../../backlog.md), from [audit 03's Q-27](../../../audit/03-qol-polish-and-roadmap.md) ("align notes to a grid, tidy notes on this screen"). [audit/DECISIONS.md](../../../audit/DECISIONS.md) was read first. Nothing in it rules on arranging. C-27 (a restore moves open notes to their restored places, through the note's `reload()`) is the path Tidy uses.

**⚠ A note-window chunk.** Notes move, and every note window gets a new message handler. The Win+D checklist runs before merge: steps 1 and 5–8 of [audit 03's list](../../../audit/03-qol-polish-and-roadmap.md#wind-regression-checklist), the Win+D-twice sequence, and two of this chunk's own (Task 5).

**Not in this chunk:**

- A grid. You chose edges.
- Snapping while resizing. Only moving snaps.
- Snapping to the Dashboard, the welcome window or other apps' windows. Only notes and the screen.
- An undo for Tidy. Tidy is a deliberate tray item, and it only moves notes.
- Tidy in the Dashboard. The tray only.
- A setting for snapping. Alt is the way out, for one drag.

## Where things stand (checked 2026-12-02)

- **Moving a note:** a press on the header, once the pointer moves 4px, calls `appWindow.startDragging()` (`dragsWindow` in `src/lib/ui/note-header.ts`). That starts Windows' own move loop, so the page gets no pointer events during the drag. Windows sends the window `WM_MOVING` with the rect it's about to move to; a handler can change that rect in place, and the window goes there instead. Snapping has to live there, in Rust.
- **Windows and paper:** a note window is its paper plus a transparent 8px margin on every side (`MARGIN` in `notes.rs` and `placement.ts`, logical pixels), which holds the CSS shadow. Snapping and tidying line up the papers, not the windows.
- **Saving a place:** the note page saves its rect 400ms after a move (`saveGeometry` → `saveRect`). A move while the note has focus is yours, so it also becomes the note's home (`homeX`, `homeY`). A snapped drag is still yours.
- **Moving other notes from outside:** when another window changes a note, the note page's `reload()` compares `x`, `y`, `width`, `height`, `homeX` and `homeY` with what it had. If they differ (and no move of yours is waiting to be saved), it goes to `targetRect()`: home if reachable, else where it was, else rescued. A restore moves notes this way (C-27). Tidy can too: write the new places as each note's position and home, announce the change, and each open note moves itself.
- **Chores:** Rust never touches the notes. `app_windows::run_chore(app, name)` opens a hidden `chore/{name}` window that does one job in JS and destroys itself. Its permissions are `src-tauri/capabilities/chores.json`.
- **The tray** (`src-tauri/src/tray.rs`): New note, Open Dashboard, Settings | Show all notes, Hide all notes | Quit. "Show all notes" runs the `show-all` chore.
- **Placement code:** `src/lib/placement.ts` has pure functions over physical-pixel rects (`Rect`, `Screen = { workArea, scale }`), tested in `placement.test.ts`. `rescue` already picks the screen a rect overlaps most, or the nearest one.
- **Win32 in Rust:** `win32.rs` and `show_desktop.rs` use the `windows` crate 0.62 with the features `Win32_Foundation`, `Win32_Graphics_Dwm`, `Win32_UI_Accessibility`, `Win32_UI_Input_KeyboardAndMouse`, `Win32_UI_WindowsAndMessaging`. Nothing subclasses a window yet. tao subclasses its own windows, and more subclasses can sit on top (`SetWindowSubclass` with our own id).
- **Tests:** `placement.test.ts`, `notes.test.ts` (a real in-memory SQLite), Rust unit tests per module, and `capabilities.test.ts`, which checks every Tauri call a window's route makes against that window's capability files.

## Decisions

Yours, from the questions (2026-12-02):

- **Snap to notes and screen edges**, not a grid.
- **Hold Alt while dragging** to move a note without snapping. No setting.
- **"Tidy notes" in the tray.**
- **Columns from the top right**, keeping the middle of the screen clear.

Mine, small enough to state rather than ask. Say if you want any of them different.

- **One gap, 8px**, between two notes' papers and between a paper and the screen's edge, for snapping and Tidy alike. **Snapping reaches 10px**: an edge within 10px of a place it can snap to goes there. Both in logical pixels, times the screen's scale.
- **What a dragged note snaps to,** on each axis separately, taking whichever is nearest:
  - Beside another note: its left edge 8px right of the other's right edge, or its right edge 8px left of the other's left edge. The same for top and bottom.
  - Lined up with another note: lefts together, rights together, tops together, bottoms together.
  - The screen: 8px in from the work area's edge (the taskbar isn't covered).
  - Only notes that are near on the other axis count. A note far below doesn't pull your note's left edge into line with its own.
- **Which notes Tidy moves:** every shown note, on either layer. Each stays on the screen it's on (the one it overlaps most). Hidden notes keep their places.
- **The order Tidy keeps:** notes are taken in columns as they sit now, rightmost first, each column top to bottom. A note joins a column when its centre is within the column's first note's width.
- **The layout:** the first column's papers are right-aligned 8px from the screen's right edge, stacking down from 8px below its top. A note that would pass 8px from the bottom starts a new column to the left, 8px left of the widest paper in the column before. If the columns run past the left edge, the rest start over at the top right, 24px down and to the left, on top of the first layer.
- **Tidy sets each note's home** to where it lands, as a drag of yours would. "Tidy notes" sits after "Hide all notes" in the tray.

## Architecture

- **Snapping is Rust's** (`src-tauri/src/snap.rs`). A pure function, `nudge(moving, others, area, gap, reach) -> (dx, dy)`, works on paper rects in physical pixels and is unit-tested. On Windows, `snap::attach(&window)` subclasses each note window when it's built. The subclass handles `WM_MOVING`: unless Alt is down, it turns the proposed window rect into a paper rect, collects the other shown notes' papers and the work area of the monitor under the proposed rect, and moves the rect by `nudge`'s answer. The module keeps its own list of note window handles: a handle is added in `attach` and removed when its window gets `WM_NCDESTROY`. So the handler never has to ask Tauri for its windows during Windows' move loop.
- **Tidy is the page's** (`placement.ts`, `notes.ts`, the chore page). `tidyNotes(notes, screens)` returns each note's new window position. The `tidy` chore reads the shown notes' saved rects and the monitors, computes the places, saves them as position and home in one statement (`setPlaces`), and announces the change. Each open note's `reload()` then moves it home. No window moves another.

## Global constraints

- Rust never touches the notes; window handles and rects are fine.
- No new npm or crate dependencies. New `windows` crate features are fine.
- `cargo fmt`, clippy with `-D warnings`, `bun run check`, lint and every test stay green.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Svelte: run svelte-autofixer on every changed component.
- Dev runs use `notes-dev.db`.

## Tasks

### Task 1: Tidy's layout (`placement.ts`)

**Files:** modify `src/lib/placement.ts`, `src/lib/placement.test.ts`.

**Produces:** `type Placed = { id: string; rect: Rect }`; `screenOf(rect: Rect, screens: Screen[]): Screen`; `tidyOrder(notes: Placed[]): Placed[]`; `tidyColumns(notes: Placed[], screen: Screen): Map<string, { x: number; y: number }>`; `tidyNotes(notes: Placed[], screens: Screen[]): Map<string, { x: number; y: number }>`. Rects are windows (paper plus margin), as saved.

- [x] **Failing tests, `placement.test.ts`**, on `primary` (1920 × 1040 at scale 1) unless said. `win(x, y, w = 276, h = 276)` is a window rect; its paper is 16px smaller each way.
  - `tidyColumns`: three notes stack down the right edge in the order top to bottom. Their windows land at x 1644 (paper right edge 1912), y 0, 268 and 536 (papers 8px apart, the first 8px down).
  - A fourth that doesn't fit (paper bottom would pass 1032) starts a second column: x 1376, y 0.
  - A column is as wide as its widest paper: after a 376-wide window in the first column, the second column's right edge is 8px left of that paper.
  - Sizes are kept; at scale 1.5 the margin and gap are 12px (`{ workArea: { x: 0, y: 0, width: 1920, height: 1040 }, scale: 1.5 }`).
  - On a screen too narrow for a second column (`{ x: 0, y: 0, width: 400, height: 600 }`, scale 1): two notes stack (windows at x 124, y 0 and 268), and the third starts over 24px down and left of the first, at x 100, y 24.
  - `tidyOrder`: two notes side by side are taken right one first; notes whose centres fall within the first one's width are one column, top to bottom.
  - `screenOf`: the screen a rect overlaps most; a rect on no screen gets the nearest.
  - `tidyNotes`: a note on `left` and one on `primary` are each tidied on their own screen.
- [x] **Run:** `bunx vitest run src/lib/placement.test.ts`. Expected: fails (not exported).
- [x] **The code**, after `rescue` (which now uses `screenOf`):

```ts
/** The screen a rect overlaps most, or the nearest one if it overlaps none. */
export function screenOf(rect: Rect, screens: Screen[]): Screen {
	const area = (screen: Screen) => {
		const shared = overlap(rect, screen.workArea);
		return shared ? shared.width * shared.height : 0;
	};
	return screens.reduce((best, screen) => {
		if (area(screen) !== area(best)) return area(screen) > area(best) ? screen : best;
		return centreDistance(rect, screen.workArea) < centreDistance(rect, best.workArea)
			? screen
			: best;
	});
}

// Tidy (R-11): the space between papers and from the screen's edge, and how
// far each layer starts from the last when the columns run out. Logical px.
const TIDY_GAP = 8;
const TIDY_STEP = 24;

export type Placed = { id: string; rect: Rect };
type Place = { x: number; y: number };

const centreX = (rect: Rect) => rect.x + rect.width / 2;

/**
 * The order Tidy keeps: columns as the notes sit now, rightmost first, each
 * top to bottom. A note joins a column when its centre is within the
 * column's first note's width.
 */
export function tidyOrder(notes: Placed[]): Placed[] {
	const columns: Placed[][] = [];
	for (const note of [...notes].sort((a, b) => centreX(b.rect) - centreX(a.rect))) {
		const column = columns.at(-1);
		const first = column?.[0].rect;
		const within =
			first !== undefined &&
			centreX(note.rect) >= first.x &&
			centreX(note.rect) <= first.x + first.width;
		if (column && within) column.push(note);
		else columns.push([note]);
	}
	return columns.flatMap((column) => column.sort((a, b) => a.rect.y - b.rect.y));
}

/**
 * Tidy on one screen: papers right-aligned in columns from the top right,
 * 8px apart, each column 8px left of the widest paper before it. Returns
 * each window's new position.
 */
export function tidyColumns(notes: Placed[], screen: Screen): Map<string, Place> {
	const s = screen.scale;
	const area = screen.workArea;
	const gap = TIDY_GAP * s;
	const margin = MARGIN * s;
	const places = new Map<string, Place>();
	const step = TIDY_STEP * s;
	// Each layer's first column and top; the column being filled.
	let layerRight = area.x + area.width - gap;
	let top = area.y + gap;
	let right = layerRight;
	let y = top;
	let widest = 0;
	for (const { id, rect } of tidyOrder(notes)) {
		const width = rect.width - 2 * margin;
		const height = rect.height - 2 * margin;
		// Past the bottom: a new column to the left (unless this one's empty).
		if (y > top && y + height > area.y + area.height - gap) {
			right -= widest + gap;
			y = top;
			widest = 0;
			// Past the left edge too: start over at the top right, one step in.
			if (right - width < area.x + gap) {
				layerRight -= step;
				top += step;
				right = layerRight;
				y = top;
			}
		}
		places.set(id, { x: Math.round(right - width - margin), y: Math.round(y - margin) });
		y += height + gap;
		widest = Math.max(widest, width);
	}
	return places;
}

/** Tidy on every screen: each note on the screen it's on. */
export function tidyNotes(notes: Placed[], screens: Screen[]): Map<string, Place> {
	if (screens.length === 0) return new Map();
	const groups = new Map<Screen, Placed[]>();
	for (const note of notes) {
		const screen = screenOf(note.rect, screens);
		groups.set(screen, [...(groups.get(screen) ?? []), note]);
	}
	return new Map([...groups].flatMap(([screen, group]) => [...tidyColumns(group, screen)]));
}
```

`rescue` becomes `return clampInto(rect, screenOf(rect, screens).workArea);` after its empty check.

- [x] **Run** the tests again. Expected: pass. **Commit:** "Tidy's layout: columns from the top right, each note on its own screen (R-11)".

### Task 2: "Tidy notes" in the tray

**Files:** modify `src/lib/notes.ts`, `src/lib/notes.test.ts`, `src/routes/chore/[name]/+page.svelte`, `src-tauri/src/tray.rs`, and `src-tauri/capabilities/chores.json` if the capabilities test asks.

**Consumes:** `tidyNotes`, `Placed` (Task 1); `savedPlacement`, `toScreen` (`note-window.ts`).

**Produces:** `setPlaces(db: Db, places: Map<string, { x: number; y: number }>, now?: number): Promise<void>`.

- [x] **Failing test, `notes.test.ts`:** `setPlaces` saves each note's `x`, `y`, `homeX` and `homeY` in one go, moves `updatedAt` but not `editedAt`, and leaves notes not in the map alone.
- [x] **Run:** `bunx vitest run src/lib/notes.test.ts`. Expected: fails.
- [x] **The code, `notes.ts`**, after `setPositions`:

```ts
/**
 * Tidy (R-11): each note's window position, saved as where it is and where
 * it lives, all in one statement.
 */
export async function setPlaces(
	db: Db,
	places: Map<string, { x: number; y: number }>,
	now = Date.now()
): Promise<void> {
	if (places.size === 0) return;
	const moves = JSON.stringify([...places].map(([id, { x, y }]) => ({ id, x, y })));
	await db.execute(
		`UPDATE notes SET x = p.x, y = p.y, home_x = p.x, home_y = p.y, updated_at = $2
		 FROM (SELECT json_extract(value, '$.id') AS id, json_extract(value, '$.x') AS x,
		              json_extract(value, '$.y') AS y FROM json_each($1)) AS p
		 WHERE notes.id = p.id`,
		[moves, now]
	);
}
```

- [x] **The chore**, before the `show-all` branch:

```ts
// tidy (R-11): the shown notes into columns on each screen. Saved as each
// note's place and home; each open note hears the change and moves there.
if (params.name === 'tidy') {
	const shown = (await listNotes(db)).filter((note) => note.visible);
	const placed = shown.flatMap((note) => {
		const rect = savedPlacement(note);
		return rect ? [{ id: note.id, rect }] : [];
	});
	const screens = (await availableMonitors()).map(toScreen);
	await setPlaces(db, tidyNotes(placed, screens));
	await announceChange('all');
	return;
}
```

- [x] **The tray:** `&MenuItem::with_id(app, "tidy", "Tidy notes", true, None::<&str>)?,` after "Hide all notes", and in `on_pick`: `"tidy" => { app_windows::run_chore(app, "tidy"); }`.
- [x] **Run** the tests (`capabilities.test.ts` included; if it says the chore can't call `availableMonitors`, add `core:window:allow-available-monitors` to `chores.json`), `bun run check`, lint, `cargo clippy`, svelte-autofixer on the chore page. **Commit:** "Tidy notes in the tray: shown notes into columns from the top right (R-11)".

### Task 3: Where a dragged note snaps (`snap.rs`, pure)

**Files:** create `src-tauri/src/snap.rs`; modify `src-tauri/src/lib.rs` (`mod snap;`).

**Produces:** `pub struct Edges { pub left: i32, pub top: i32, pub right: i32, pub bottom: i32 }` (`Clone, Copy, Debug, PartialEq`); `pub fn nudge(moving: Edges, others: &[Edges], area: Edges, gap: i32, reach: i32) -> (i32, i32)`; `pub const GAP: f64 = 8.0; pub const REACH: f64 = 10.0; pub const MARGIN: f64 = 8.0;` (logical px).

- [x] **Failing Rust tests** in `snap.rs`'s `mod tests`, with `gap` 8 and `reach` 10, an `area` of 0,0–1920,1040 and `other` at 1000,100–1260,360 (260 square):
  - 5px short of sitting beside it on the right (left edge at 1263): `dx` is 5, so the gap is 8.
  - The same on its left, above and below.
  - 6px below its top while beside it: `dy` is -6 (tops line up), with `dx` for the gap at the same time.
  - Lefts line up when stacked under it (left edge at 1004, top at 372): `dx` -4, `dy` 4.
  - With no other notes, within 10px of the screen's right edge (right edge at 1907): `dx` 5 (8px in).
  - 11px away from anything: `(0, 0)`.
  - A note far below (its top 300px under the moving note's bottom) doesn't line up lefts with it.
  - Two candidates: the nearer wins.
- [x] **Run:** `cargo test snap` in `src-tauri`. Expected: fails to compile.
- [x] **The code:**

```rust
//! Snapping (R-11): where a dragged note's paper lines up with the other
//! notes and the screen's edge. Physical pixels; the window code turns
//! window rects into papers before asking.

/// The gap between two papers, and between a paper and the screen's edge;
/// how near an edge has to be to snap; a note window's transparent margin.
/// Logical pixels.
pub const GAP: f64 = 8.0;
pub const REACH: f64 = 10.0;
pub const MARGIN: f64 = 8.0;

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Edges {
  pub left: i32,
  pub top: i32,
  pub right: i32,
  pub bottom: i32,
}

/// The smallest of `moves` within `reach`, or 0.
fn nearest(moves: impl Iterator<Item = i32>, reach: i32) -> i32 {
  moves
    .filter(|by| by.abs() <= reach)
    .min_by_key(|by| by.abs())
    .unwrap_or(0)
}

/// How far to move `moving` so it snaps: beside another paper (`gap` apart),
/// lined up with one, or `gap` in from the screen's edge. Each axis on its
/// own; only papers near on the other axis count.
pub fn nudge(moving: Edges, others: &[Edges], area: Edges, gap: i32, reach: i32) -> (i32, i32) {
  let near = gap + reach;
  let beside_rows = others
    .iter()
    .filter(|o| moving.top < o.bottom + near && moving.bottom > o.top - near);
  let beside_columns = others
    .iter()
    .filter(|o| moving.left < o.right + near && moving.right > o.left - near);

  let dx = nearest(
    beside_rows
      .flat_map(|o| {
        [
          o.right + gap - moving.left,
          o.left - gap - moving.right,
          o.left - moving.left,
          o.right - moving.right,
        ]
      })
      .chain([area.left + gap - moving.left, area.right - gap - moving.right]),
    reach,
  );
  let dy = nearest(
    beside_columns
      .flat_map(|o| {
        [
          o.bottom + gap - moving.top,
          o.top - gap - moving.bottom,
          o.top - moving.top,
          o.bottom - moving.bottom,
        ]
      })
      .chain([area.top + gap - moving.top, area.bottom - gap - moving.bottom]),
    reach,
  );
  (dx, dy)
}
```

- [x] **Dead code:** nothing calls `nudge` until Task 4, and on macOS nothing ever will (the snapping is Windows only). The module starts with `#![cfg_attr(not(windows), allow(dead_code))]`, and in this task also `#![allow(dead_code)]` with a comment that Task 4 removes it.
- [x] **Run** `cargo test`, clippy, `cargo fmt`. **Commit:** "Where a dragged note snaps: beside, lined up, or in from the screen's edge (R-11)".

### Task 4: Snapping while you drag (`WM_MOVING`)

**Files:** modify `src-tauri/src/snap.rs`, `src-tauri/src/notes.rs`, `src-tauri/Cargo.toml`.

**Consumes:** `nudge`, `Edges`, `GAP`, `REACH`, `MARGIN` (Task 3).

- [x] **`Cargo.toml`:** add `"Win32_Graphics_Gdi"`, `"Win32_UI_HiDpi"` and `"Win32_UI_Shell"` to the `windows` features.
- [x] **The code, `snap.rs`:**

```rust
#[cfg(windows)]
mod window {
  use super::{Edges, GAP, MARGIN, REACH, nudge};
  use std::sync::Mutex;
  use tauri::WebviewWindow;
  use windows::Win32::Foundation::{HWND, LPARAM, LRESULT, RECT, WPARAM};
  use windows::Win32::Graphics::Gdi::{GetMonitorInfoW, MONITOR_DEFAULTTONEAREST, MONITORINFO, MonitorFromRect};
  use windows::Win32::UI::HiDpi::GetDpiForWindow;
  use windows::Win32::UI::Input::KeyboardAndMouse::{GetKeyState, VK_MENU};
  use windows::Win32::UI::Shell::{DefSubclassProc, RemoveWindowSubclass, SetWindowSubclass};
  use windows::Win32::UI::WindowsAndMessaging::{GetWindowRect, IsWindowVisible, WM_MOVING, WM_NCDESTROY};

  /// Our subclass's id among the window's subclasses (tao has its own).
  const ID: usize = 0x5354_4b59;

  /// Every note window's handle, as isize (HWND isn't Send).
  static NOTES: Mutex<Vec<isize>> = Mutex::new(Vec::new());

  fn scale(hwnd: HWND) -> f64 {
    f64::from(unsafe { GetDpiForWindow(hwnd) }) / 96.0
  }

  /// A window rect's paper: in by the margin on every side.
  fn paper(rect: RECT, scale: f64) -> Edges {
    let m = (MARGIN * scale).round() as i32;
    Edges { left: rect.left + m, top: rect.top + m, right: rect.right - m, bottom: rect.bottom - m }
  }

  /// The other shown notes' papers.
  fn others(moving: HWND) -> Vec<Edges> {
    let handles = NOTES.lock().map(|notes| notes.clone()).unwrap_or_default();
    handles
      .into_iter()
      .map(|handle| HWND(handle as *mut _))
      .filter(|&hwnd| hwnd != moving && unsafe { IsWindowVisible(hwnd) }.as_bool())
      .filter_map(|hwnd| {
        let mut rect = RECT::default();
        unsafe { GetWindowRect(hwnd, &mut rect) }.ok()?;
        Some(paper(rect, scale(hwnd)))
      })
      .collect()
  }

  /// The work area of the monitor under `rect`.
  fn work_area(rect: &RECT) -> Option<Edges> {
    let monitor = unsafe { MonitorFromRect(rect, MONITOR_DEFAULTTONEAREST) };
    let mut info = MONITORINFO { cbSize: size_of::<MONITORINFO>() as u32, ..Default::default() };
    unsafe { GetMonitorInfoW(monitor, &mut info) }.as_bool().then(|| {
      let r = info.rcWork;
      Edges { left: r.left, top: r.top, right: r.right, bottom: r.bottom }
    })
  }

  unsafe extern "system" fn on_message(
    hwnd: HWND,
    message: u32,
    wparam: WPARAM,
    lparam: LPARAM,
    _id: usize,
    _data: usize,
  ) -> LRESULT {
    match message {
      // Windows is about to move the note to *lparam. Alt held: move freely.
      WM_MOVING if unsafe { GetKeyState(i32::from(VK_MENU.0)) } >= 0 => {
        let rect = unsafe { &mut *(lparam.0 as *mut RECT) };
        let s = scale(hwnd);
        if let Some(area) = work_area(rect) {
          let gap = (GAP * s).round() as i32;
          let reach = (REACH * s).round() as i32;
          let (dx, dy) = nudge(paper(*rect, s), &others(hwnd), area, gap, reach);
          rect.left += dx;
          rect.right += dx;
          rect.top += dy;
          rect.bottom += dy;
        }
        LRESULT(1)
      }
      WM_NCDESTROY => {
        if let Ok(mut notes) = NOTES.lock() {
          notes.retain(|&handle| handle != hwnd.0 as isize);
        }
        let _ = unsafe { RemoveWindowSubclass(hwnd, Some(on_message), ID) };
        unsafe { DefSubclassProc(hwnd, message, wparam, lparam) }
      }
      _ => unsafe { DefSubclassProc(hwnd, message, wparam, lparam) },
    }
  }

  /// Snaps this note while it's dragged.
  pub fn attach(window: &WebviewWindow) {
    let Ok(hwnd) = window.hwnd() else { return };
    if let Ok(mut notes) = NOTES.lock() {
      notes.push(hwnd.0 as isize);
    }
    if !unsafe { SetWindowSubclass(hwnd, Some(on_message), ID, 0) }.as_bool() {
      log::warn!("Couldn't attach snapping to {}", window.label());
    }
  }
}

#[cfg(windows)]
pub use window::attach;
```

(Exact `windows` 0.62 signatures, such as whether `GetWindowRect` returns `Result` and `IsWindowVisible` a `BOOL`, are checked against the compiler, as in `win32.rs`.)

- [x] **`notes.rs`:** in `build_note_window`'s `#[cfg(windows)]` block, after `hide_from_alt_tab`: `crate::snap::attach(&window);`. Remove Task 3's `#![allow(dead_code)]` (the `not(windows)` one stays).
- [x] **Run** `cargo test`, `cargo clippy --all-targets -- -D warnings`, `cargo fmt`. **Commit:** "Notes snap to each other and the screen's edge while dragged; Alt moves freely (R-11)".

### Task 5: DESIGN.md, decisions, checks, Win+D, merge

- [x] **DESIGN.md**, note windows: a **Snapping** bullet (to notes, beside 8px apart or lined up, 8px in from the screen's edge, within 10px, papers not windows, Alt to move freely, only moving snaps), and **Tidy notes** (the tray, columns from the top right, the order kept, sizes kept, layers over 24px when full, home set). The tray's item list, wherever DESIGN.md lists it.
- [x] **audit/DECISIONS.md:** a row for R-11 / Q-27: edges not a grid; Alt, no setting; Tidy in the tray, columns from the top right; no undo. **docs/backlog.md:** R-11 done in 1.2. **The roadmap:** 2B row 5 says so.
- [x] `bun run check`, lint, `bun run test`, `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test`, svelte-autofixer on the chore page.
- [x] **With you, in the dev build:**
  - Drag a note slowly towards another: it jumps to sit 8px beside it, and its top lines up when close. Keep dragging: it lets go after 10px. The same above and below, and at each screen edge (8px in, never under the taskbar).
  - Hold Alt while dragging: no snapping.
  - Snap to a note on top while dragging a desktop note, and the other way round.
  - Let go of a snapped note, quit and relaunch: it's where it snapped.
  - "Tidy notes" with five or six notes of different sizes: columns from the top right, 8px apart, in the order they sat, sizes kept. Hidden notes don't move. Quit and relaunch: they stay tidied.
  - On a scaled screen if you have one (150%): gaps look the same.
  - **Win+D:** steps 1 and 5–8 of audit 03's list, the Win+D-twice sequence, and two of this chunk's: drag a desktop note while Win+D has the desktop raised (it moves and snaps, and stays visible); "Tidy notes" while the desktop is raised (the notes move and stay visible).
- [x] Results written below; tick the tasks. Push, CI green, merge into `1.2` with `--no-ff`, push `1.2`.

## Results (2026-12-02)

- Commits on `2b-chunk-5-arrange`: Tidy's layout (87bfd21), Tidy notes in the tray (254a270), the snap math (a45c305), snapping while you drag (155cc2f), the docs (f684f8c).
- **Went as planned, with two notes:**
  - The plan's narrow-screen test used a 600px screen, which fits two columns; it became 400 × 600, where the third note starts over 24px in. Tidy's overflow check was rewritten to start a new layer only when a new column won't fit.
  - The snap tests and Tidy's layout tests were written with the code rather than run failing first. Each expected number was worked out by hand.
- Checks: `bun run check` and lint clean; 391 tests in 34 files; `cargo fmt`, clippy with `-D warnings` and 43 Rust tests pass; svelte-autofixer clean on the chore page. `capabilities.test.ts` passed without a change to `chores.json` (`core:default` allows `availableMonitors`).
- **With the owner in the dev build, all passed:** snapping beside, lined up and at the screen's edges, letting go past 10px, Alt to move freely, across layers, a snapped note's place after a relaunch; Tidy notes with notes of different sizes, hidden notes left alone, the layout after a relaunch. Win+D steps 1 and 5–8, Win+D twice, dragging and tidying while the desktop is raised.
