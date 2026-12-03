# 2B chunk 4: Reminders, implementation plan

> Built step by step in-session, one task at a time. Each change gets a test that fails first, where the code can be tested. Steps use checkboxes (`- [ ]`) for tracking.

**Goal:** "Hide until…" a time: the note hides, and comes back in front when it's due.

- More actions (in the note, and in the Dashboard pane) gets "Hide until…": In 1 hour, This evening, Tomorrow morning, Next week, or a date and time you pick.
- At that time the note comes back above your windows, without taking the keyboard from what you're typing in, and settles back to its own layer once you click anywhere.
- Missed while the app was closed: it comes back at launch, the same way.
- The Dashboard shows a waiting note with a clock badge after its name. Showing it early cancels the wait.

**Spec:** [the Phase 2 roadmap](2026-12-01-phase-2-roadmap.md), 2B chunk 4. Backlog row R-09 in [docs/backlog.md](../../backlog.md), from [audit 03's Q-24](../../../audit/03-qol-polish-and-roadmap.md). [audit/DECISIONS.md](../../../audit/DECISIONS.md) was read first: C-03 (notes the app shows don't take focus from the Dashboard) and D-34 (the header's buttons, with the rest in More actions) constrain this chunk. The `wake_at` column came in [chunk 1](2026-12-02-2b-chunk-1-migration.md).

**⚠ A note-window chunk.** Notes appear on their own and change layer. The Win+D checklist runs before merge: steps 1 and 5–8 of [audit 03's list](../../../audit/03-qol-polish-and-roadmap.md#wind-regression-checklist), the Win+D-twice sequence, and two of this chunk's own (Task 7).

**Not in this chunk:**

- A Windows notification or a sound (your call: it comes back quietly).
- "Hide until…" on a Dashboard row, or in the tray.
- Repeating reminders, or a reminder on a note that stays visible.
- Snoozing a note that just came back. Hide until… again does it.

## Where things stand (checked 2026-12-02)

- **`wakeAt`** (`Note.wakeAt: number | null`, column `wake_at`): saved by `updateNote`, carried by backups. Nothing sets or reads it yet.
- **Rust never touches the notes.** A hidden "chore" window does database work for it: `app_windows::run_chore(app, name)` opens `chore/{name}`, which does one job and destroys itself (`src/routes/chore/[name]/+page.svelte`). At launch, the `restore` chore opens every visible note with `openNoteWindows(ids)`. `run_chore` does nothing if that chore's window is already open. (`database.rs` borrows the pool only to checkpoint.)
- **Opening a note:** `open_note(app, id, focus)` builds the window hidden, at `note/{id}` (`?focus` with focus). The page moves it to its saved place, then calls `set_note_layer(layer, focus)`, which shows it on its layer. Without focus, `give_front_back` hands the foreground back to whatever had it (C-03).
- **Desktop notes:** `set_note_raised(true)` lifts one above the other normal windows (bottom flag off, on top on then off); `set_note_raised(false)` sinks it again. The note page raises on focus and sinks on blur. Both do nothing while Win+D has the desktop raised (`ShowDesktop::is_raised`).
- **Hiding:** the note page's `hide()` saves `{ visible: false, content }` and destroys the window. The Dashboard's eye calls `updateNote(db, id, { visible })` and opens or closes the window. The tray's "Show all notes" runs the `show-all` chore (`showAllNotes`), and "Hide all notes" emits `notes:hide-all`.
- **More actions** (`src/lib/ui/NoteMenu.svelte`): colour swatches, Add title or Rename, Hide/Show completed, Duplicate, Move to Trash. Items are 32px `menuitem` buttons from one `item(icon, label, action)` snippet. The menu is a `Popover` that stops at the window's bottom and scrolls.
- **The Dashboard row** (`NoteRow.svelte`): swatch, kind icon, the name, the time, then the buttons. `describeTime` gives the time column's full text, read with the row through a hidden `{id}-when` span.
- **Tests:** `notes.test.ts` (a real in-memory SQLite with the app's migrations), `NoteMenu.svelte.test.ts`, `NoteRow.svelte.test.ts`, `page.svelte.test.ts` for the note page (it fakes the window and `invoke`). Rust has unit tests per module.

## Decisions

Yours, from the questions (2026-12-02):

- **Presets plus a picker:** In 1 hour, This evening, Tomorrow morning, Next week, then "Pick a date and time…".
- **It comes back in front, quietly:** above your windows, without taking focus, back to its own layer once you click anywhere. No sound, no notification.
- **In the note's More actions and the Dashboard pane's.** Not on the row.
- **The Dashboard shows a clock badge** after a waiting note's name, with the time as its tooltip. The time column stays the edit time.

Mine, small enough to state rather than ask. Say if you want any of them different.

- **The presets:**
  - In 1 hour: now plus 60 minutes.
  - This evening: 6 pm today. From 5 pm on it becomes "Tomorrow evening", 6 pm tomorrow, so it's never under an hour away.
  - Tomorrow morning: 9 am tomorrow.
  - Next week: 9 am next Monday (a week on, if today is Monday).
  - Each shows its time on the right in `{typography.caption}`: "7:42 PM", "6:00 PM", "Tue 9:00 AM", "Mon 9:00 AM", in the system's format.
- **The menu:** "Hide until…" (`alarm-clock`) sits after Duplicate, before Move to Trash. It turns the menu into its own page: a back row ("Hide until", `arrow-left`), the presets, then "Pick a date and time…" (`calendar`), which shows a `datetime-local` field (starting at tomorrow 9 am, nothing before now) and a "Hide" button. Closing the menu goes back to its first page.
- **A note that's already hidden** (in the pane) can be given a time too. It stays hidden and comes back then.
- **Showing a note cancels its wait,** whichever way: the Dashboard's eye, "Show all notes", or Hide until… then Show. Moving a note to the Trash cancels it too, so a restored note doesn't pop up later.
- **The badge:** `alarm-clock` at 14px in `{colors.ink-subtle}` after the name. Its tooltip, and the row's description for screen readers, say "Back at 6:00 PM", "Back tomorrow at 9:00 AM", "Back Mon at 9:00 AM" (within a week) or "Back 4 Mar at 9:00 AM".
- **The timer is Rust's, the notes are the page's.** When you choose a time, the page saves it and tells Rust the time (`schedule_wake(at)`). Rust keeps a list of times and a thread that sleeps until the earliest, at most 30 s at a time (so a PC waking from sleep catches up within 30 s). When one is due it runs a `wake` chore, which finds every note that's due in the database, shows them, and asks Rust to bring them back. Rust doesn't keep ids: a time whose note was shown or trashed in the meantime just runs a chore that finds nothing.
- **At launch,** the `restore` chore first wakes every note that came due while the app was closed, then opens the visible notes (the woken ones in front), then hands Rust the times still to come.
- **Bringing a note back** (`bring_back`, a window command the note page calls once a desktop note is on screen; a note on top is above everything already): the note is raised, and a thread watches the foreground window every 250 ms; when it changes to anything but the note (you clicked somewhere), the note sinks to the desktop again. If you click the note itself, its own focus handling takes over, as now. While Win+D has the desktop raised, a desktop note is above everything anyway, so there's nothing to do.

## Architecture

- `src/lib/wake.ts` (new): `wakeChoices(now: Date): WakeChoice[]` (`{ label: string; at: number }`), `nextMorning(now: Date): Date` (the picker's start), `describeWake(at: number, now: number, locale?: string): string` ("Back at 6:00 PM"), and `wakeLabel(at: number, now: number, locale?: string): string` (the menu's right-hand time).
- `src/lib/notes.ts`:
  - `updateNote` clears `wake_at` whenever it shows a note (`visible: true`) and no `wakeAt` is given.
  - `showAllNotes` and `trashNote` clear `wake_at`.
  - `wakeDueNotes(db: Db, now = Date.now()): Promise<string[]>`: shows every hidden, untrashed note whose `wake_at <= now`, clears its `wake_at`, and returns their ids, in one statement (`UPDATE … RETURNING id`).
- `src-tauri/src/wake.rs` (new): `Wakes` state (the times, a `Condvar`), the `schedule_wake(at: i64)` command, `watch(app)` (the thread), and a pure `due(times: &mut Vec<i64>, now: i64) -> bool` for tests.
- `src-tauri/src/notes.rs`:
  - `open_note` gains `wake: bool`. It opens the window at `note/{id}?wake`.
  - A new window command `bring_back(window)`: raise a desktop note, and sink it again when the foreground changes. `win32::front()` already reads the foreground window.
- `src/lib/note-window.ts`: `openNoteWindows(ids, { wake })` passes it through; `bringBack()` and `scheduleWake(at)` wrap the two commands.
- `src/routes/chore/[name]/+page.svelte`: the `wake` chore, and `restore` waking and scheduling first.
- `src/routes/note/[id]/+page.svelte`: `hideUntil(at)`, and `bringBack()` after the first `setNoteLayer` when the URL has `wake`.
- `src/lib/ui/NoteMenu.svelte`: a new optional prop `onhideuntil?: (at: number) => void` and the "Hide until" page.
- `src/lib/ui/NotePane.svelte` and `src/routes/+page.svelte`: the pane's `onhideuntil`.
- `src/lib/ui/NoteRow.svelte`: the badge.
- `DESIGN.md`, the backlog and DECISIONS.md.

## Global constraints

- Bun, Svelte 5 runes, Tailwind v4, Vitest; Rust with `cargo fmt` and clippy `-D warnings`. No new dependencies, JS or Rust.
- Rust never reads or writes notes; chores do.
- DESIGN.md's tokens, the popover menu items (32px, rounded fill on hover), 120ms hover, 160ms menus; reduced motion drops movement.
- Icons are Mage (`~icons/mage/...`).
- The scrollbar rule (`src/lib/scrollbars.test.ts`).
- Contrast themes keep every state readable.
- svelte-autofixer on every changed component. Prettier after edits.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. The chunk merges into `1.2` locally with `--no-ff` once CI passes.

## Tasks

### Task 1: The times (`wake.ts`)

**Files:** create `src/lib/wake.ts`, `src/lib/wake.test.ts`.

**Produces:** `type WakeChoice = { label: string; at: number }`, `wakeChoices(now: Date): WakeChoice[]`, `nextMorning(now: Date): Date`, `wakeLabel(at: number, now: number, locale?: string): string`, `describeWake(at: number, now: number, locale?: string): string`.

- [x] **Failing tests, `wake.test.ts`**, with fixed local dates (`new Date(2026, 11, 2, 14, 30)` is Wednesday 2 Dec 2026, 2:30 pm) and `locale` `'en-GB'` where text is checked:
  - At 2:30 pm, `wakeChoices` gives, in order: "In 1 hour" at 3:30 pm; "This evening" at 6 pm today; "Tomorrow morning" at 9 am Thursday; "Next week" at 9 am Monday 7 Dec.
  - At 5:00 pm the second is "Tomorrow evening", 6 pm Thursday.
  - On a Monday, "Next week" is the Monday a week on.
  - `nextMorning` at 2:30 pm Wednesday is 9 am Thursday; at 1 am it's 9 am the same day.
  - `wakeLabel`: today gives the time only ("18:00"); another day gives the weekday and time ("Mon 09:00").
  - `describeWake`: "Back at 18:00" today, "Back tomorrow at 09:00", "Back Mon at 09:00" within a week, "Back 14 Dec at 09:00" after that.
- [x] **Run:** `bunx vitest run src/lib/wake.test.ts`. Expected: fails (no module).
- [x] **The code:**

```ts
// "Hide until…" (R-09): the times the menu offers, and how a waiting note's
// time reads. Local time, in the system's formats (or `locale`).

export type WakeChoice = { label: string; at: number };

const HOUR = 3_600_000;

function at(day: Date, hours: number, plusDays = 0): Date {
	const next = new Date(day);
	next.setDate(next.getDate() + plusDays);
	next.setHours(hours, 0, 0, 0);
	return next;
}

/** 9 am: today if it's still before then, else tomorrow. The picker's start. */
export function nextMorning(now: Date): Date {
	return now.getHours() < 9 ? at(now, 9) : at(now, 9, 1);
}

/** In 1 hour, this (or tomorrow) evening, tomorrow morning, next Monday. */
export function wakeChoices(now: Date): WakeChoice[] {
	const evening = now.getHours() < 17;
	// Monday is 1: days to the next Monday, a full week on a Monday.
	const toMonday = (8 - now.getDay()) % 7 || 7;
	return [
		{ label: 'In 1 hour', at: now.getTime() + HOUR },
		{
			label: evening ? 'This evening' : 'Tomorrow evening',
			at: at(now, 18, evening ? 0 : 1).getTime()
		},
		{ label: 'Tomorrow morning', at: at(now, 9, 1).getTime() },
		{ label: 'Next week', at: at(now, 9, toMonday).getTime() }
	];
}

const DAY = 24 * HOUR;

function sameDay(a: Date, b: Date): boolean {
	return a.toDateString() === b.toDateString();
}

/** The menu's right-hand time: "18:00" today, "Mon 09:00" another day. */
export function wakeLabel(when: number, now: number, locale?: string): string {
	const date = new Date(when);
	const time = date.toLocaleTimeString(locale, { timeStyle: 'short' });
	if (sameDay(date, new Date(now))) return time;
	return `${date.toLocaleDateString(locale, { weekday: 'short' })} ${time}`;
}

/** The badge's tooltip: "Back at 18:00", "Back tomorrow at …", "Back Mon at …", "Back 14 Dec at …". */
export function describeWake(when: number, now: number, locale?: string): string {
	const date = new Date(when);
	const today = new Date(now);
	const time = date.toLocaleTimeString(locale, { timeStyle: 'short' });
	if (sameDay(date, today)) return `Back at ${time}`;
	if (sameDay(date, at(today, 0, 1))) return `Back tomorrow at ${time}`;
	const day =
		when - now < 7 * DAY
			? date.toLocaleDateString(locale, { weekday: 'short' })
			: date.toLocaleDateString(locale, { day: 'numeric', month: 'short' });
	return `Back ${day} at ${time}`;
}
```

- [x] **Run** it again. Expected: pass. **Commit:** "Hide until: the times it offers, and how a waiting note's time reads (R-09)".

### Task 2: Waiting and waking in the database (`notes.ts`)

**Files:** modify `src/lib/notes.ts`, `src/lib/notes.test.ts`.

**Produces:** `wakeDueNotes(db: Db, now?: number): Promise<string[]>`; `updateNote`, `showAllNotes` and `trashNote` clear `wakeAt` as stated.

- [x] **Failing tests, `notes.test.ts`:**
  - `updateNote(db, id, { visible: true })` on a note with `wakeAt: 5000` leaves `wakeAt` null. `updateNote(db, id, { visible: false, wakeAt: 5000 })` saves both. `updateNote(db, id, { color: 'mint' })` leaves `wakeAt` alone.
  - `showAllNotes` clears `wakeAt` on the notes it shows; `trashNote` clears it.
  - `wakeDueNotes(db, 5000)` with notes waiting until 4000 (hidden), 5000 (hidden), 6000 (hidden), one at 3000 in the Trash, and a visible one: returns the first two ids, which are now visible with `wakeAt` null and `updatedAt` 5000. The 6000 one and the trashed one are untouched.
  - `wakeDueNotes` with nothing due returns `[]`.
- [x] **Run:** `bunx vitest run src/lib/notes.test.ts`. Expected: the new tests fail.
- [x] **The code:**
  - In `updateNote`, before `changedFields`:

```ts
// Showing a note, by any route, cancels its "Hide until…" (R-09).
if (changes.visible === true && !('wakeAt' in changes)) changes = { ...changes, wakeAt: null };
```

- `showAllNotes`: `SET visible = 1, wake_at = NULL, updated_at = $1`. `trashNote`: `SET deleted_at = $2, wake_at = NULL, updated_at = $2`.
- New:

```ts
/**
 * "Hide until…" (R-09): shows every hidden note whose time has come, outside
 * the Trash, and returns their ids. One statement, so a note is woken once.
 */
export async function wakeDueNotes(db: Db, now = Date.now()): Promise<string[]> {
	const rows = await db.select<{ id: string }[]>(
		`UPDATE notes SET visible = 1, wake_at = NULL, updated_at = $1
		 WHERE wake_at IS NOT NULL AND wake_at <= $1 AND visible = 0 AND deleted_at IS NULL
		 RETURNING id`,
		[now]
	);
	return rows.map((row) => row.id);
}
```

The test database's `select` runs `prepare(sql).all()`, which handles `RETURNING`; so does the SQL plugin's `select` (SQLite 3.35+). If the plugin turns out not to, the hand check in Task 7 shows it: split it into a `SELECT` and an `UPDATE … WHERE id IN (…)` keyed on the same condition.

- [x] **Run** them again, then `bun run check`. **Commit:** "Showing or trashing a note cancels its wait, and due notes wake in one go (R-09)".

### Task 3: Rust's timer (`wake.rs`)

**Files:** create `src-tauri/src/wake.rs`; modify `src-tauri/src/lib.rs`.

**Produces:** the command `schedule_wake(at: i64)`; `wake::watch(app)` started in `setup`; it runs `app_windows::run_chore(app, "wake")` when a time comes.

- [x] **Failing Rust tests** in `wake.rs`'s `mod tests`, on the pure helpers:
  - `due(&mut vec![5, 1, 9], 5)` is true and leaves `[9]`; `due(&mut vec![9], 5)` is false and leaves `[9]`; `due(&mut vec![], 5)` is false.
  - `wait_for(&[9_000], 1_000)` is 8 s; `wait_for(&[100_000], 0)` is capped at 30 s; `wait_for(&[], 0)` is 30 s; a time already past gives zero.
- [x] **Run:** `cargo test wake` in `src-tauri`. Expected: fails to compile (no module).
- [x] **The code:**

```rust
//! "Hide until…" (R-09): Rust keeps the times notes are due back, not the
//! notes. When one comes, the wake chore finds every due note in the database
//! and shows it. A time whose note was shown early finds nothing.

use std::sync::{Condvar, Mutex};
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Manager, State};

/// Never sleeps longer, so a PC waking from sleep catches up within this.
const MAX_WAIT: Duration = Duration::from_secs(30);

#[derive(Default)]
pub struct Wakes {
  times: Mutex<Vec<i64>>,
  changed: Condvar,
}

/// Milliseconds since 1970, like the notes' times.
fn now() -> i64 {
  SystemTime::now()
    .duration_since(UNIX_EPOCH)
    .map(|d| d.as_millis() as i64)
    .unwrap_or(0)
}

/// Drops every time that has come. True if any had.
fn due(times: &mut Vec<i64>, now: i64) -> bool {
  let before = times.len();
  times.retain(|&at| at > now);
  times.len() != before
}

/// How long to sleep: until the earliest time, at most MAX_WAIT.
fn wait_for(times: &[i64], now: i64) -> Duration {
  times
    .iter()
    .min()
    .map(|&at| Duration::from_millis(at.saturating_sub(now).max(0) as u64))
    .unwrap_or(MAX_WAIT)
    .min(MAX_WAIT)
}

/// A note was hidden until `at`.
#[tauri::command]
pub fn schedule_wake(wakes: State<Wakes>, at: i64) {
  wakes.times.lock().unwrap().push(at);
  wakes.changed.notify_one();
}

pub fn watch(app: &AppHandle) {
  app.manage(Wakes::default());
  let app = app.clone();
  std::thread::spawn(move || {
    let wakes = app.state::<Wakes>();
    let mut times = wakes.times.lock().unwrap();
    loop {
      // A wake chore still running might miss this one: try again shortly.
      if due(&mut times, now()) && !crate::app_windows::run_chore(&app, "wake") {
        times.push(now() + 2_000);
      }
      let wait = wait_for(&times, now());
      times = wakes.changed.wait_timeout(times, wait).unwrap().0;
    }
  });
}
```

In `lib.rs`: `mod wake;`, `wake::schedule_wake` in the invoke handler, and `wake::watch(app.handle());` in `setup` before the restore chore. `app_windows::run_chore` returns `bool`: false when that chore's window is already open (its existing guard), so the timer can retry a time it would otherwise drop. Its other callers ignore it.

- [x] **Run** `cargo test`, `cargo clippy --all-targets -- -D warnings`, `cargo fmt`. **Commit:** "Rust keeps the times hidden notes are due back, and runs the wake chore (R-09)".

### Task 4: Waking: the chores and coming back in front

**Files:** modify `src-tauri/src/notes.rs`, `src-tauri/src/lib.rs`, `src/lib/note-window.ts`, `src/routes/chore/[name]/+page.svelte`, `src/routes/note/[id]/+page.svelte`, `src/routes/note/[id]/page.svelte.test.ts`.

**Consumes:** `wakeDueNotes` (task 2), `schedule_wake` and the `wake` chore name (task 3).

**Produces:** `openNoteWindows(ids: string[], options?: { wake?: boolean }): Promise<number>`, `scheduleWake(at: number): Promise<void>`, `bringBack(): Promise<void>`.

- [x] **Failing tests, the note page's `page.svelte.test.ts`:** a desktop note opened with `?wake` in the URL calls `bring_back` once, after `set_note_layer`. A note on top with `?wake`, and any note without it, never do.
- [x] **Run.** Expected: fails.
- [x] **Rust, `notes.rs`:**
  - `open_note(app, id, focus, wake)`: with `wake`, the path is `note/{id}?wake`. `openNoteWindow` and `openNoteWindows` pass `wake: false` by default.
  - New:

```rust
/// A desktop note whose "Hide until…" came (R-09): in front, without focus.
/// (A note on top is in front already; the page doesn't call this for one.) It's raised until the foreground window changes, then sinks again. If
/// that change is to the note itself, its own focus handling takes over.
#[tauri::command]
pub fn bring_back(window: WebviewWindow) -> Result<(), String> {
  // Above everything already while Win+D has the desktop raised.
  if window.state::<ShowDesktop>().is_raised() {
    return Ok(());
  }
  set_note_raised(window.clone(), true)?;
  #[cfg(windows)]
  {
    let before = crate::win32::front();
    std::thread::spawn(move || loop {
      std::thread::sleep(std::time::Duration::from_millis(250));
      let Ok(hwnd) = window.hwnd() else { return };
      let now = crate::win32::front();
      if now == before {
        continue;
      }
      if now != Some(hwnd) {
        let _ = set_note_raised(window, false);
      }
      return;
    });
  }
  Ok(())
}
```

    Match `before`/`now`'s types to what `win32::front()` returns. A destroyed window ends the thread through `hwnd()` failing.

- Register `notes::bring_back` in `lib.rs`.
- [x] **JS, `note-window.ts`:** `openNoteWindows(ids, { wake = false } = {})` passes `wake` to `open_note`; `scheduleWake(at)` invokes `schedule_wake`; `bringBack()` invokes `bring_back`.
- [x] **The note page:** after its first `setNoteLayer(layer, focus)`, `if (page.url.searchParams.has('wake') && note.layer === 'desktop') await bringBack();`.
- [x] **The chores:**

```ts
// wake: Rust's timer says a "Hide until…" time came. restore (launch) wakes
// what came due while the app was closed, then opens every visible note, and
// hands Rust the times still to come.
if (params.name === 'wake' || params.name === 'restore') {
	const woken = await wakeDueNotes(db);
	if (woken.length > 0) {
		await announceChange('all');
		await openNoteWindows(woken, { wake: true });
	}
	if (params.name === 'wake') return;
	const notes = await listNotes(db);
	const others = notes.filter((note) => note.visible && !woken.includes(note.id));
	await openNoteWindows(others.map((note) => note.id));
	for (const note of notes) if (note.wakeAt !== null) await scheduleWake(note.wakeAt);
	return;
}
```

(Inside the existing `try`, so the window is still destroyed in `finally`. `show-all` keeps its own branch.)

- [x] **Run** the tests, `bun run check`, Rust checks, svelte-autofixer on the note page. **Commit:** "A due note comes back in front without taking focus, and at launch if it was missed (R-09)".

### Task 5: Choosing a time (More actions)

**Files:** modify `src/lib/ui/NoteMenu.svelte`, `src/lib/ui/NoteMenu.svelte.test.ts`, `src/routes/note/[id]/+page.svelte`, `src/lib/ui/NotePane.svelte`, `src/lib/ui/NotePane.svelte.test.ts`, `src/routes/+page.svelte`.

**Consumes:** `wakeChoices`, `wakeLabel`, `nextMorning` (task 1); `scheduleWake` (task 4).

- [x] **Failing tests, `NoteMenu.svelte.test.ts`:**
  - With `onhideuntil`, the menu has "Hide until…" after Duplicate; without it, none.
  - Clicking it shows the page: a "Back" button, then the four presets by name, then "Pick a date and time…". The first page's items are gone.
  - Clicking "Tomorrow morning" closes the menu and calls `onhideuntil` with 9 am tomorrow (`vi.setSystemTime` fixes now).
  - "Pick a date and time…" shows a "Date and time" field holding tomorrow 9 am, with `min` now; filling it with a time and clicking "Hide" calls `onhideuntil` with that time. A time in the past disables "Hide".
  - "Back" returns to the first page; closing and reopening the menu starts on the first page.
- [x] **Failing tests, `NotePane.svelte.test.ts`:** the pane's More actions has "Hide until…", and a preset calls the pane's `onhideuntil`.
- [x] **Run.** Expected: fail.
- [x] **The menu.** `NoteMenu` gains `onhideuntil?: (at: number) => void` and `let page: 'main' | 'wake' = $state('main')`, reset to `'main'` on the popover's `toggle` event when it closes. On the wake page:

```svelte
{#snippet choice(label: string, when: number)}
	<button
		type="button"
		role="menuitem"
		class="flex h-8 w-full items-center gap-2 rounded-sm px-2 type-body whitespace-nowrap transition-colors duration-120 ease-out hover:bg-fill"
		onclick={() => pick(() => onhideuntil?.(when))}>
		<span class="flex-1 text-left">{label}</span>
		<span class="type-caption text-ink-subtle tabular-nums">{wakeLabel(when, Date.now())}</span>
	</button>
{/snippet}
```

The choices are computed when the page opens (`wakeChoices(new Date())`), so "In 1 hour" is an hour from then. The picker: an `<input type="datetime-local" aria-label="Date and time">` bound to a string, `min` now, starting at `nextMorning`; "Hide" is a primary `Button`, disabled unless the value parses to a time after now. The field follows the theme (`color-scheme` is already set by the app).

- [x] **The note page:** `hideUntil(at)`: `saveContent.cancel()`, `persist({ visible: false, wakeAt: at, content: note.content })`, `scheduleWake(at)`, then `appWindow.destroy()`. Pass `onhideuntil={(at) => void hideUntil(at)}`.
- [x] **The pane and Dashboard:** `NotePane` gains `onhideuntil` and passes it to its `NoteMenu` (not in the Trash). The Dashboard's `hideUntil(note, at)`: `updateNote(db, id, { visible: false, wakeAt: at })`, `announceChange(id)`, `closeNoteWindow(id)`, `scheduleWake(at)`, `load()`.
- [x] **Run** the tests, `bun run check`, lint, svelte-autofixer on `NoteMenu`, `NotePane`, both pages. **Commit:** "Hide until… in More actions: four presets or a time you pick (R-09)".

### Task 6: The Dashboard's clock badge

**Files:** modify `src/lib/ui/NoteRow.svelte`, `src/lib/ui/NoteRow.svelte.test.ts`.

**Consumes:** `describeWake` (task 1).

- [x] **Failing tests, `NoteRow.svelte.test.ts`:**
  - A hidden note with `wakeAt` shows an `alarm-clock` badge whose `title` is `describeWake(wakeAt, now)`, and the row's description (`{id}-when`) ends with it.
  - A visible note with a stale `wakeAt`, a note without one, and a row in the Trash show no badge.
- [x] **Run.** Expected: fail.
- [x] **The code:** after the name span, when `!note.visible && note.wakeAt !== null && !inTrash`:

```svelte
<span class="shrink-0 text-ink-subtle" title={waking} aria-hidden="true">
	<AlarmClockIcon class="size-3.5" />
</span>
```

with `const waking = $derived(note.wakeAt === null ? '' : describeWake(note.wakeAt, now))`, and the hidden `{id}-when` span reading `{described}{waking ? `. ${waking}` : ''}`.

- [x] **Run**, check, svelte-autofixer. **Commit:** "The Dashboard marks a waiting note with a clock and its time (R-09)".

### Task 7: DESIGN.md, decisions, checks, Win+D, merge

- [x] **DESIGN.md:** More actions' new item and its page (the presets, their times, the picker); "a note's time came" in the note windows section (in front without focus, settles back on the next click); the row's clock badge; `alarm-clock`, `calendar` and `arrow-left` in the icon table.
- [x] **audit/DECISIONS.md:** a row for Q-24 / R-09: quiet return, no notification; in More actions only. **docs/backlog.md:** R-09 done in 1.2.
- [x] `bun run check`, lint, `bun run test`, `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test`, svelte-autofixer on every changed component.
- [x] **With you, in the dev build:**
  - Hide a desktop note "In 1 hour" with the clock nudged: easier, pick a time two minutes ahead. It hides; the Dashboard shows the badge and its time. At the time it comes back above your windows while you type elsewhere, and your typing isn't interrupted. Click another window: the note sinks to the desktop.
  - The same with a note on top.
  - Hide one until two minutes ahead, quit the app, wait past the time, start it: the note is back, in front.
  - Show a waiting note early with the Dashboard's eye: no badge, and it doesn't pop up later.
  - **Win+D:** steps 1 and 5–8 of audit 03's list, the Win+D-twice sequence, and two of this chunk's: a desktop note waking while Win+D has the desktop raised stays visible; a note that just came back, then Win+D twice, behaves like any desktop note.
- [x] Results written below; tick the tasks. Push, CI green, merge into `1.2` with `--no-ff`, push `1.2`.

## Results (2026-12-02)

- Commits on `2b-chunk-4-reminders`: the times (c53e50e), waiting and waking in the database (b788d0b), Rust's timer (c098a64), coming back in front (92a405b), the menu page (3e0f5e4), the clock badge (e6f77d0), the docs (c9abc67).
- **Went as planned, with three changes found while building:**
  - The menu goes back to its first page when More actions is clicked, not on the popover's `toggle` event. That's the only way it opens, and it keeps the menu free of an event listener.
  - The picker shows in place of "Pick a date and time…" on the same page, not on a third one. Focus moves to the Back row when the page opens and to the field when the picker does.
  - The menu's Hide until tests put the More actions button on the right, as in a note. The menu hangs left from the button's right edge, so with the button at the left its wider page ran off the screen and Hide couldn't be clicked.
- Checks: `bun run check` and lint clean; 382 tests in 34 files; `cargo fmt`, clippy with `-D warnings` and 37 Rust tests pass; svelte-autofixer clean on `NoteMenu`, `NotePane` and `NoteRow`. The pages' older suggestions (`hotkeyWorks`, `nameWindow`, `bind:this`) predate this chunk.
- **With the owner in the dev build, all passed:** hide until a time two minutes ahead, then the note comes back in front without taking focus and settles back on the next click; the same for a note on top; quit and relaunch past the time; show early with the eye. Win+D steps 1 and 5–8, Win+D twice, a note waking while the desktop is raised, and a note that just came back then Win+D twice.
