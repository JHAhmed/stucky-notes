# 2B chunk 6: Text size keys and daily backups, implementation plan

> Built step by step in-session, one task at a time. Each change gets a test that fails first, where the code can be tested. Steps use checkboxes (`- [ ]`) for tracking.

**Goal:** Ctrl+=, Ctrl+- and Ctrl+0 change the note text size from any note or the Dashboard, and the app backs your notes up every day to a folder you pick.

- Ctrl+= and Ctrl+- step through Small, Medium and Large. Ctrl+0 goes back to Medium. It's the one setting Settings already has, so every note changes together.
- Settings → Backup has a "Daily backup" row. Pick a folder and the first backup is written straight away, then one each day. The last 7 are kept.
- If a backup fails, the row says why, the Dashboard's sidebar shows a notice that takes you there, and the app tries again every hour.

**Spec:** [the Phase 2 roadmap](2026-12-01-phase-2-roadmap.md), 2B chunk 6. Backlog rows R-03 (Q-21) and R-04 (Q-15) in [docs/backlog.md](../../backlog.md). [audit/DECISIONS.md](../../../audit/DECISIONS.md) was read first: it has Q-21 as "not built, no per-note size" and Q-15 as "not needed yet". The 2026-12-01 pass made both Phase 2 work, so Task 6 updates those rows. "No per-note size" still holds.

**Not a ⚠ chunk.** No note window moves, changes layer or gets new window code. The note page gains one line in its key handler. The backup runs in a hidden chore window, like the wake and restore chores.

**Not in this chunk:**

- More sizes, a per-note size, or scaling the Dashboard's own text (D-38 stays a Roadmap row).
- Ctrl+scroll.
- A setting for how many backups to keep, or how often.
- A list of daily backups to restore from. Restore already opens any of these files.
- Backing up settings. The backup file holds notes only, as it does now.

## Where things stand (checked 2026-12-02)

- **Text size:** `noteFontSize` (12, 14 or 16) in settings.json. `saveSetting` saves it and emits `settings:changed`, which reaches every window, the sender included. The root layout applies it in each window, and the Dashboard copies the change into its `settings`. So a key handler only has to call `saveSetting`.
- **WebView2's zoom keys are off.** wry passes `zoom_hotkeys_enabled` to `SetIsZoomControlEnabled`, and nothing in the app turns it on. Whether the page still gets the keys is checked by hand in Task 6.
- **Key handlers:** the note page and the Dashboard each have an `onkeydown` on `svelte:window`. The hotkey recorder in Settings captures its keys first and stops them there. The row editor uses none of these keys.
- **Backups:** `makeBackup(notes, now)` in `backup.ts` returns the file's text. `BackupSettings.svelte` collects the notes and the Trash, and Rust's `save_backup` shows the picker and writes. `files.rs` has the rule "The page never sends a path", and its `plain()` turns a file error into a sentence.
- **Database work from Rust:** `app_windows::run_chore(app, name)` opens a hidden window that works in JS and destroys itself. It returns false while that chore is still running. A chore name the page doesn't know falls through and opens every visible note, so the new branch has to `return`.
- **Status from Rust:** `updates.rs` keeps a status in managed state and emits `update:status`. `updates.ts` reads it and listens. The sidebar and Settings show it.
- **Dev and installed builds share settings.json.** A dev run must not write its test notes over the real backups, or delete them.
- **Rust has no date library of its own,** and this chunk doesn't add one.

## Decisions

Yours, from the questions (2026-12-02):

- **The same three sizes.** Ctrl+0 is Medium.
- **The keys work in notes and the Dashboard.**
- **Keep the last 7** daily backups, with no setting. Only files this feature named are ever deleted.
- **A failure shows in Settings and the Dashboard,** and it retries every hour.

Mine, small enough to state rather than ask. Say if you want any of them different.

- **Off until you pick a folder.** "Turn off" stops it and leaves the files alone.
- **Once each calendar day,** your local day, while the app runs. It's checked every minute, the first time a minute after launch. A PC that was off all day has no file for that day.
- **File names:** `stucky-notes-daily-MYPC-2026-12-02.json`. The PC's name is in it because the folder may be in OneDrive, and two PCs sharing one would otherwise overwrite each other's. Each PC deletes only its own files. Manual backups (`stucky-notes-backup-….json`) are never touched.
- **A second backup on the same day** (you picked the folder again) replaces that day's file.
- **Written safely:** to a `.part` file first, flushed to the disk, then renamed. Old files go only after the new one is in place, and the new one is never among those deleted, even if the PC's clock was wrong.
- **No notes at all, Trash included: nothing is written.** An emptied database shouldn't push your good backups out with empty ones.
- **A missing folder isn't made again.** If it's gone (a USB drive unplugged, say), that's a failure with a message.
- **Dev builds use their own setting and file name** (`stucky-notes-dev-daily-…`), so testing can't touch the real ones.
- **The keys also match `+`** (Ctrl+Shift+= on a US keyboard, the plus key on a German one) **and the number pad.**

## Architecture

- **`src/lib/text-size.ts`** has two pure functions (which key means what, and the next size) and `onTextSizeKey(event)`, which both pages call first in their handlers. Steps run one after another, so two quick presses move two sizes.
- **Rust owns the schedule, the folder and the files** (`src-tauri/src/daily.rs`). Its own command shows the picker and saves the folder. A thread checks once a minute whether a backup is due and runs the `backup` chore. The chore reads every note and hands the text to `save_daily_backup`, which names, writes and rotates. No page sends a path. As with the hotkey, the saved folder relies on a convention: the store plugin lets pages write settings.json, and nothing in our code does so for this key.
- **One lock** (`Daily`) covers choosing, turning off, trying and saving, so turning it off during a save can't turn it back on. The commands are async, so waiting on the lock never blocks the main thread.
- **Status** goes the way updates go: `daily_status` to read it, and a `backup:status` event on every change. The Dashboard holds it, and passes it to the sidebar and Settings.

## Global constraints

- Rust never touches the notes.
- No new npm packages, crates or crate features.
- It must still compile on macOS (CI checks that).
- `cargo fmt`, clippy with `-D warnings`, `bun run check`, lint and every test stay green.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Svelte: run svelte-autofixer on every changed component.
- Dev runs use `notes-dev.db`.

## Tasks

### Task 1: The text size keys

**Files:** create `src/lib/text-size.ts`, `src/lib/text-size.test.ts`; modify `src/routes/note/[id]/+page.svelte`, `src/routes/+page.svelte`, `src/lib/shortcuts.ts`.

**Produces:** `type SizeStep = 'bigger' | 'smaller' | 'reset'`; `sizeStep(event: Keys): SizeStep | null`; `stepped(size: NoteFontSize, step: SizeStep): NoteFontSize`; `onTextSizeKey(event: KeyboardEvent): boolean`.

- [x] **Failing tests, `text-size.test.ts`:**

```ts
import { describe, expect, it } from 'vitest';
import { sizeStep, stepped } from './text-size';

const press = (
	key: string,
	code: string,
	held: { [K in 'ctrlKey' | 'altKey' | 'metaKey']?: boolean } = {}
) => sizeStep({ key, code, ctrlKey: true, altKey: false, metaKey: false, ...held });

describe('sizeStep', () => {
	it('knows the three keys, with Shift for + and on the number pad', () => {
		expect(press('=', 'Equal')).toBe('bigger');
		expect(press('+', 'Equal')).toBe('bigger');
		expect(press('+', 'NumpadAdd')).toBe('bigger');
		expect(press('-', 'Minus')).toBe('smaller');
		expect(press('-', 'NumpadSubtract')).toBe('smaller');
		expect(press('0', 'Digit0')).toBe('reset');
		expect(press('0', 'Numpad0')).toBe('reset');
	});

	it('follows what the key types on other layouts', () => {
		// German: + has its own key, and - sits where US has /.
		expect(press('+', 'BracketRight')).toBe('bigger');
		expect(press('-', 'Slash')).toBe('smaller');
		// French: the 0 key types à without Shift.
		expect(press('à', 'Digit0')).toBe('reset');
	});

	it('needs Ctrl alone: AltGr is Ctrl+Alt', () => {
		expect(press('=', 'Equal', { ctrlKey: false })).toBeNull();
		expect(press('=', 'Equal', { altKey: true })).toBeNull();
		expect(press('=', 'Equal', { metaKey: true })).toBeNull();
		expect(press('a', 'KeyA')).toBeNull();
	});
});

describe('stepped', () => {
	it('steps through the three sizes and stops at the ends', () => {
		expect(stepped(12, 'bigger')).toBe(14);
		expect(stepped(14, 'bigger')).toBe(16);
		expect(stepped(16, 'bigger')).toBe(16);
		expect(stepped(16, 'smaller')).toBe(14);
		expect(stepped(12, 'smaller')).toBe(12);
	});

	it('goes back to Medium', () => {
		expect(stepped(12, 'reset')).toBe(14);
		expect(stepped(16, 'reset')).toBe(14);
	});
});
```

- [x] Run `bun run test src/lib/text-size.test.ts`. Expected: fails, no such module.
- [x] **`src/lib/text-size.ts`:**

```ts
import { DEFAULT_SETTINGS, loadSettings, saveSetting, type NoteFontSize } from './settings';

// Ctrl+=, Ctrl+- and Ctrl+0 (R-03) change the one note text size that
// Settings has, for every note. WebView2's own zoom keys are off.

type Keys = Pick<KeyboardEvent, 'key' | 'code' | 'ctrlKey' | 'altKey' | 'metaKey'>;

export type SizeStep = 'bigger' | 'smaller' | 'reset';

const SIZES: readonly NoteFontSize[] = [12, 14, 16];

/**
 * What the key types, not where it sits: + and - move between layouts. The 0
 * key counts by place too, since French types it with Shift.
 */
export function sizeStep(event: Keys): SizeStep | null {
	if (!event.ctrlKey || event.altKey || event.metaKey) return null;
	if (event.key === '0' || event.code === 'Digit0') return 'reset';
	if (event.key === '=' || event.key === '+') return 'bigger';
	return event.key === '-' ? 'smaller' : null;
}

export function stepped(size: NoteFontSize, step: SizeStep): NoteFontSize {
	if (step === 'reset') return DEFAULT_SETTINGS.noteFontSize;
	return SIZES[SIZES.indexOf(size) + (step === 'bigger' ? 1 : -1)] ?? size;
}

async function change(step: SizeStep) {
	const { noteFontSize } = await loadSettings();
	const next = stepped(noteFontSize, step);
	if (next !== noteFontSize) await saveSetting('noteFontSize', next);
}

// One at a time, so a second quick press starts from the first one's size.
let last: Promise<void> = Promise.resolve();

/** For a window's keydown handler. True if it was one of the three keys. */
export function onTextSizeKey(event: KeyboardEvent): boolean {
	const step = sizeStep(event);
	if (!step) return false;
	event.preventDefault();
	const changed = last.then(() => change(step));
	// The next press still works after a save that failed.
	last = changed.catch(() => {});
	// Rethrown where nothing catches it, so the layout logs it.
	void changed.finally(() => {});
	return true;
}
```

- [x] Run the tests again. Expected: pass.
- [x] **The note page:** import `onTextSizeKey` from `#lib/text-size.ts`; first line of `onkeydown`: `if (onTextSizeKey(event)) return;`
- [x] **The Dashboard:** the same import, and the same first line in its `onkeydown`.
- [x] **`shortcuts.ts`:** in "In a note", before "Keep on top, or not":

```ts
				{
					action: 'Bigger or smaller text',
					detail: 'In every note. Works in the Dashboard too',
					combos: [
						['Ctrl', '+'],
						['Ctrl', '-']
					]
				},
				{ action: 'Medium text again', combos: [['Ctrl', '0']] },
```

- [x] `bun run check`, lint, `bun run test`, svelte-autofixer on both pages.
- [x] Commit: `Ctrl+=, Ctrl+- and Ctrl+0 change the note text size (R-03)`

### Task 2: Naming, writing and rotating the files (`daily.rs`, pure)

**Files:** create `src-tauri/src/daily.rs`; modify `src-tauri/src/lib.rs` (`mod daily;` before `mod database;`).

**Produces:** `is_day(&str) -> bool`; `prefix(pc: Option<String>) -> String`; `extra(names: Vec<String>, prefix: &str, kept: &str) -> Vec<String>`; `write(folder: &Path, prefix: &str, day: &str, contents: &str) -> io::Result<()>`; `struct Saved { folder: String, last: Option<i64>, offset: i64 }`; `due(saved: &Saved, tried: Option<i64>, now: i64) -> bool`; `RETRY_MS`.

- [x] **Failing tests** at the end of `daily.rs`. Above them, for now, the constants, `Saved` and the functions' signatures from the next step but one, each with a `todo!()` body:

```rust
#[cfg(test)]
mod tests {
  use super::*;

  const P: &str = "stucky-notes-daily-PC-";

  fn name(day: &str) -> String {
    format!("{P}{day}.json")
  }

  fn saved(last: Option<i64>, offset: i64) -> Saved {
    Saved {
      folder: "x".to_owned(),
      last,
      offset,
    }
  }

  #[test]
  fn a_day_is_only_digits_and_dashes() {
    assert!(is_day("2026-12-02"));
    for bad in ["", "2026-12-2", "2026/12/02", "2026-12-02 ", r"..\..\abcd"] {
      assert!(!is_day(bad), "{bad:?} should be refused");
    }
  }

  #[test]
  fn the_pc_name_is_safe_in_a_file_name() {
    assert!(prefix(Some("DESKTOP-A1".to_owned())).ends_with("-daily-DESKTOP-A1-"));
    assert!(prefix(Some(r"a\b:c".to_owned())).ends_with("-daily-abc-"));
    assert!(prefix(None).ends_with("-daily-pc-"));
  }

  #[test]
  fn keeps_the_newest_seven() {
    let names = (1..=9).map(|n| name(&format!("2026-12-0{n}"))).collect();
    assert_eq!(
      extra(names, P, &name("2026-12-09")),
      vec![name("2026-12-02"), name("2026-12-01")]
    );
  }

  #[test]
  fn never_deletes_the_new_one_or_anyone_elses() {
    // Eight written while the clock was a year ahead, then today's.
    let mut names: Vec<_> = (1..=8).map(|n| name(&format!("2027-12-0{n}"))).collect();
    names.push(name("2026-12-02"));
    for other in [
      "stucky-notes-backup-2026-01-01.json",
      "stucky-notes-daily-PC-2-2026-01-01.json",
      "stucky-notes-daily-PC-2026-01-01 (1).json",
      "stucky-notes-daily-PC-2026-01-01.json.part",
      "holiday.json",
    ] {
      names.push(other.to_owned());
    }
    assert_eq!(
      extra(names, P, &name("2026-12-02")),
      vec![name("2027-12-02"), name("2027-12-01")]
    );
  }

  #[test]
  fn writes_replaces_and_rotates() {
    let folder = std::env::temp_dir().join(format!("stucky-test-{}", uuid::Uuid::new_v4()));
    fs::create_dir(&folder).unwrap();
    fs::write(folder.join("mine.json"), "mine").unwrap();
    for n in 1..=8 {
      write(&folder, P, &format!("2026-12-0{n}"), "old").unwrap();
    }
    write(&folder, P, "2026-12-08", "new").unwrap();
    let mut names: Vec<_> = fs::read_dir(&folder)
      .unwrap()
      .map(|entry| entry.unwrap().file_name().into_string().unwrap())
      .collect();
    names.sort();
    let mut expected = vec!["mine.json".to_owned()];
    expected.extend((2..=8).map(|n| name(&format!("2026-12-0{n}"))));
    assert_eq!(names, expected);
    let latest = fs::read_to_string(folder.join(name("2026-12-08"))).unwrap();
    assert_eq!(latest, "new");
    fs::remove_dir_all(&folder).unwrap();
  }

  #[test]
  fn a_missing_folder_is_an_error_not_a_new_folder() {
    let folder = std::env::temp_dir().join(format!("stucky-test-{}", uuid::Uuid::new_v4()));
    let error = write(&folder, P, "2026-12-02", "x").unwrap_err();
    assert_eq!(error.kind(), io::ErrorKind::NotFound);
    assert!(!folder.exists());
  }

  #[test]
  fn due_once_each_local_day() {
    let hour = 60 * 60 * 1000;
    let day = 24 * hour;
    assert!(due(&saved(None, 0), None, 10 * day));
    let utc = saved(Some(10 * day + hour), 0);
    assert!(!due(&utc, None, 10 * day + 23 * hour));
    assert!(due(&utc, None, 11 * day));
    // India is UTC+5:30, so getTimezoneOffset() is -330: the day turns at 18:30 UTC.
    let india = saved(Some(10 * day + hour), -330);
    assert!(!due(&india, None, 10 * day + 18 * hour));
    assert!(due(&india, None, 10 * day + 19 * hour));
  }

  #[test]
  fn a_failed_try_waits_an_hour() {
    let never = saved(None, 0);
    assert!(!due(&never, Some(1_000), 1_000 + RETRY_MS - 1));
    assert!(due(&never, Some(1_000), 1_000 + RETRY_MS));
    // The clock went back: don't wait for it to catch up.
    assert!(due(&never, Some(1_000), 500));
  }
}
```

- [x] Run `cargo test daily` in `src-tauri`. Expected: the eight tests fail at `todo!()`.
- [x] **The code:**

```rust
//! Daily backups (R-04): one file a day in a folder you picked, keeping the
//! last 7. Rust keeps the folder and the schedule, and names and deletes the
//! files. The notes come from the backup chore, since Rust never touches the
//! database. No page sends a path.

use std::fs::{self, File};
use std::io::{self, Write};
use std::path::Path;

use serde::{Deserialize, Serialize};

/// Dev runs share settings.json with the installed app, so they keep their
/// own folder and file name: test notes never replace the real backups.
const KIND: &str = if tauri::is_dev() {
  "stucky-notes-dev-daily"
} else {
  "stucky-notes-daily"
};

const KEEP: usize = 7;
/// After a try that didn't work, or never answered.
const RETRY_MS: i64 = 60 * 60 * 1000;
const DAY_MS: i64 = 24 * 60 * 60 * 1000;

/// What settings.json remembers. Only Rust writes it.
#[derive(Clone, Debug, Deserialize, Serialize)]
struct Saved {
  folder: String,
  /// When the last backup was written, in milliseconds since 1970.
  last: Option<i64>,
  /// JS's getTimezoneOffset() then: the minutes to add to local time for UTC.
  offset: i64,
}

/// "2026-12-02", and nothing that could change a file's folder.
fn is_day(text: &str) -> bool {
  text.len() == 10
    && text.bytes().enumerate().all(|(i, b)| match i {
      4 | 7 => b == b'-',
      _ => b.is_ascii_digit(),
    })
}

/// "stucky-notes-daily-MYPC-". The PC's name is there because the folder may
/// be synced: two PCs sharing one don't overwrite or delete each other's.
fn prefix(pc: Option<String>) -> String {
  let pc: String = pc
    .unwrap_or_default()
    .chars()
    .filter(|c| c.is_alphanumeric() || matches!(c, '-' | '_'))
    .collect();
  let pc = if pc.is_empty() { "pc" } else { &pc };
  format!("{KIND}-{pc}-")
}

/// The files to delete, newest first: ours past the newest KEEP. `kept` is
/// the one just written, which stays whatever its date says.
fn extra(names: Vec<String>, prefix: &str, kept: &str) -> Vec<String> {
  let mut ours: Vec<String> = names
    .into_iter()
    .filter(|name| name != kept)
    .filter(|name| {
      name
        .strip_prefix(prefix)
        .and_then(|rest| rest.strip_suffix(".json"))
        .is_some_and(is_day)
    })
    .collect();
  // Only the date differs, so the names sort by day.
  ours.sort_by(|a, b| b.cmp(a));
  ours.split_off(ours.len().min(KEEP - 1))
}

/// Writes the day's file, then deletes the ones past the last 7. It's written
/// beside itself and renamed, so a crash never leaves half a backup.
fn write(folder: &Path, prefix: &str, day: &str, contents: &str) -> io::Result<()> {
  let name = format!("{prefix}{day}.json");
  let part = folder.join(format!("{name}.part"));
  let written = File::create(&part)
    .and_then(|mut file| {
      file.write_all(contents.as_bytes())?;
      file.sync_all()
    })
    .and_then(|()| fs::rename(&part, folder.join(&name)));
  if let Err(error) = written {
    let _ = fs::remove_file(&part);
    return Err(error);
  }
  // The new backup is safe. Not tidying up is only worth a log line.
  let names = match fs::read_dir(folder) {
    Ok(entries) => entries
      .filter_map(|entry| entry.ok()?.file_name().into_string().ok())
      .collect(),
    Err(error) => {
      log::warn!("Couldn't list the old backups: {error}");
      return Ok(());
    }
  };
  for old in extra(names, prefix, &name) {
    if let Err(error) = fs::remove_file(folder.join(&old)) {
      log::warn!("Couldn't delete the old backup {old}: {error}");
    }
  }
  Ok(())
}

/// The local day, counted from 1970.
fn day_of(ms: i64, offset: i64) -> i64 {
  (ms - offset * 60_000).div_euclid(DAY_MS)
}

/// No backup yet on this local day, and no failed try within the last hour.
fn due(saved: &Saved, tried: Option<i64>, now: i64) -> bool {
  let done = saved
    .last
    .is_some_and(|last| day_of(last, saved.offset) == day_of(now, saved.offset));
  let waiting = tried.is_some_and(|at| (at..at + RETRY_MS).contains(&now));
  !done && !waiting
}
```

- [x] `cargo test daily`. Expected: 8 pass. Clippy calls these functions unused until Task 3, so Tasks 2 and 3 share one commit.

### Task 3: The schedule and the commands (`daily.rs`)

**Files:** modify `src-tauri/src/daily.rs`, `src-tauri/src/files.rs`, `src-tauri/src/wake.rs`, `src-tauri/src/lib.rs`.

**Consumes:** Task 2's functions; `app_windows::run_chore(app, name) -> bool`; `settings::{get, FILE}`.

**Produces:** commands `daily_status() -> Status`, `choose_daily_folder() -> Result<(), String>`, `stop_daily_backups() -> Result<(), String>`, `save_daily_backup(contents: String, day: String, offset: i64) -> Result<(), String>`, `daily_backup_failed(message: String)`; the event `backup:status` with `{ folder: string | null, last: number | null, problem: string | null }`; `daily::watch(&AppHandle)`; it runs the chore named `backup`.

- [x] **`files.rs`:** `pub(crate) enum Doing` and `pub(crate) fn plain`. **`wake.rs`:** `pub(crate) fn now`.
- [x] **`daily.rs`,** the rest. The imports become:

```rust
use std::fs::{self, File};
use std::io::{self, Write};
use std::path::Path;
use std::sync::{Mutex, MutexGuard, PoisonError};
use std::thread;
use std::time::Duration;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager, WebviewWindow};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_store::StoreExt;

use crate::files::{Doing, plain};
use crate::wake::now;
```

and after `due`:

```rust
/// Its name in settings.json. Dev runs have their own (see KIND).
const KEY: &str = if tauri::is_dev() {
  "dailyBackupDev"
} else {
  "dailyBackup"
};

const CHECK_EVERY: Duration = Duration::from_secs(60);

/// What this run of the app knows. Its lock also covers the saved folder, so
/// turning backups off can't cross with a save that's finishing.
#[derive(Default)]
pub struct Daily(Mutex<Tries>);

#[derive(Default)]
struct Tries {
  /// The last try, if it hasn't worked.
  tried: Option<i64>,
  problem: Option<String>,
}

/// What Settings and the sidebar show.
#[derive(Clone, Serialize)]
pub struct Status {
  folder: Option<String>,
  last: Option<i64>,
  problem: Option<String>,
}

fn lock(daily: &Daily) -> MutexGuard<'_, Tries> {
  daily.0.lock().unwrap_or_else(PoisonError::into_inner)
}

fn saved(app: &AppHandle) -> Option<Saved> {
  serde_json::from_value(crate::settings::get(app, KEY)?).ok()
}

/// None turns daily backups off.
fn remember(app: &AppHandle, saved: Option<&Saved>) -> Result<(), String> {
  let store = app
    .store(crate::settings::FILE)
    .map_err(|e| e.to_string())?;
  match saved {
    Some(saved) => {
      let value = serde_json::to_value(saved).map_err(|e| e.to_string())?;
      store.set(KEY, value);
    }
    None => {
      store.delete(KEY);
    }
  }
  store.save().map_err(|e| e.to_string())
}

fn status(app: &AppHandle, tries: &Tries) -> Status {
  let saved = saved(app);
  Status {
    last: saved.as_ref().and_then(|saved| saved.last),
    folder: saved.map(|saved| saved.folder),
    problem: tries.problem.clone(),
  }
}

fn announce(app: &AppHandle, tries: &Tries) {
  if let Err(error) = app.emit("backup:status", status(app, tries)) {
    log::warn!("Couldn't announce the backup status: {error}");
  }
}

/// Runs the backup chore if one is due. It answers with save_daily_backup or
/// daily_backup_failed. If it never answers, the next try is an hour later.
fn back_up_if_due(app: &AppHandle, tries: &mut Tries) {
  let now = now();
  if saved(app).is_some_and(|saved| due(&saved, tries.tried, now))
    && crate::app_windows::run_chore(app, "backup")
  {
    tries.tried = Some(now);
  }
}

pub fn watch(app: &AppHandle) {
  app.manage(Daily::default());
  let app = app.clone();
  thread::spawn(move || {
    loop {
      // Sleeping first keeps it out of the way of launch.
      thread::sleep(CHECK_EVERY);
      back_up_if_due(&app, &mut lock(&app.state::<Daily>()));
    }
  });
}

// The commands are async, which runs them off the main thread: the lock may
// be held while a slow network folder is written to.

#[tauri::command]
pub async fn daily_status(app: AppHandle) -> Status {
  let daily = app.state::<Daily>();
  let tries = lock(&daily);
  status(&app, &tries)
}

/// Asks for the folder, saves it, and backs up straight away. Nothing changes
/// if you cancel.
#[tauri::command]
pub async fn choose_daily_folder(app: AppHandle, window: WebviewWindow) -> Result<(), String> {
  let Some(picked) = app
    .dialog()
    .file()
    .set_parent(&window)
    .blocking_pick_folder()
  else {
    return Ok(());
  };
  let folder = picked.into_path().map_err(|e| e.to_string())?;
  let chosen = Saved {
    folder: folder.to_string_lossy().into_owned(),
    last: None,
    offset: 0,
  };
  let daily = app.state::<Daily>();
  let mut tries = lock(&daily);
  remember(&app, Some(&chosen))?;
  *tries = Tries::default();
  announce(&app, &tries);
  back_up_if_due(&app, &mut tries);
  Ok(())
}

/// The files already written stay.
#[tauri::command]
pub async fn stop_daily_backups(app: AppHandle) -> Result<(), String> {
  let daily = app.state::<Daily>();
  let mut tries = lock(&daily);
  remember(&app, None)?;
  *tries = Tries::default();
  announce(&app, &tries);
  Ok(())
}

/// The backup chore's notes. `day` and `offset` are the PC's local day, which
/// only JS knows.
#[tauri::command]
pub async fn save_daily_backup(
  app: AppHandle,
  contents: String,
  day: String,
  offset: i64,
) -> Result<(), String> {
  if !is_day(&day) {
    return Err("Bad day".to_owned());
  }
  let daily = app.state::<Daily>();
  let mut tries = lock(&daily);
  // Turned off while the chore ran.
  let Some(saved) = saved(&app) else {
    return Ok(());
  };
  let prefix = prefix(std::env::var("COMPUTERNAME").ok());
  let result = write(Path::new(&saved.folder), &prefix, &day, &contents)
    .map_err(|e| plain(&e, Doing::Save))
    .and_then(|()| {
      let saved = Saved {
        last: Some(now()),
        offset,
        ..saved
      };
      remember(&app, Some(&saved)).map_err(|e| format!("Something went wrong: {e}."))
    });
  match result {
    Ok(()) => *tries = Tries::default(),
    Err(problem) => {
      log::warn!("The daily backup failed: {problem}");
      tries.problem = Some(problem);
    }
  }
  announce(&app, &tries);
  Ok(())
}

/// The chore couldn't read the notes, or hand them over.
#[tauri::command]
pub async fn daily_backup_failed(app: AppHandle, message: String) {
  log::warn!("The daily backup failed: {message}");
  let daily = app.state::<Daily>();
  let mut tries = lock(&daily);
  tries.problem = Some("Stucky Notes couldn't read your notes.".to_owned());
  announce(&app, &tries);
}
```

- [x] **`lib.rs`:** the five commands after `files::open_backup` in the handler list, and after `database::watch(app.handle());`:

```rust
      // A backup each day, if you picked a folder for them (R-04).
      daily::watch(app.handle());
```

- [x] `cargo fmt`, `cargo clippy --all-targets -- -D warnings`, `cargo test`.
- [x] Commit: `Daily backups: the schedule, the files and their rotation (R-04)`

### Task 4: The backup chore

**Files:** modify `src/lib/notes.ts`, `src/lib/notes.test.ts`, `src/lib/backup.ts`, `src/lib/backup.test.ts`, `src/lib/ui/BackupSettings.svelte`, `src/routes/chore/[name]/+page.svelte`.

**Consumes:** `save_daily_backup` and `daily_backup_failed` from Task 3.

**Produces:** `listEverything(db: Db): Promise<Note[]>` (notes, then the Trash); `dayStamp(date: Date): string`.

- [x] **Failing tests.** In `notes.test.ts`, with `listEverything` added to the import:

```ts
describe('listEverything', () => {
	it('gives the notes, then the Trash', async () => {
		const kept = await createNote(db, {}, 1000);
		const trashed = await createNote(db, {}, 2000);
		await trashNote(db, trashed.id, 3000);
		const ids = (await listEverything(db)).map((note) => note.id);
		expect(ids).toEqual([kept.id, trashed.id]);
	});
});
```

In `backup.test.ts`, with `dayStamp` added to the import:

```ts
describe('dayStamp', () => {
	it('is the local day, with two digits each', () => {
		expect(dayStamp(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
		expect(dayStamp(new Date(2026, 11, 12, 0, 1))).toBe('2026-12-12');
	});
});
```

- [x] Run both files. Expected: the new tests fail, "is not a function".
- [x] **`notes.ts`,** after `listTrash`:

```ts
/** What a backup holds: every note, and the Trash. */
export async function listEverything(db: Db): Promise<Note[]> {
	const [notes, trash] = await Promise.all([listNotes(db), listTrash(db)]);
	return [...notes, ...trash];
}
```

- [x] **`backup.ts`,** before `makeBackup`:

```ts
/** "2026-11-28", in your local time, for file names. */
export function dayStamp(date: Date): string {
	const two = (n: number) => String(n).padStart(2, '0');
	return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}
```

- [x] **`BackupSettings.svelte`:** delete `allNotes` and `day`, and use `listEverything(db)` and `dayStamp` in their place. `two` stays for the export's time. `listTrash` leaves the import.
- [x] **The chore page:** import `invoke`, `dayStamp`, `makeBackup` and `listEverything`, and add this before the `show-all` branch:

```ts
// backup (R-04): Rust says a daily backup is due. It names, writes and
// rotates the files (src-tauri/src/daily.rs). With no notes there's
// nothing to keep, and an empty file would push a good one out.
if (params.name === 'backup') {
	try {
		const notes = await listEverything(db);
		if (notes.length === 0) return;
		const now = new Date();
		await invoke('save_daily_backup', {
			contents: makeBackup(notes, now.getTime()),
			day: dayStamp(now),
			offset: now.getTimezoneOffset()
		});
	} catch (error) {
		await invoke('daily_backup_failed', { message: String(error) });
	}
	return;
}
```

- [x] `bun run check`, lint, `bun run test` (`capabilities.test.ts` included), svelte-autofixer on both components.
- [x] Commit: `The backup chore hands every note to Rust once a day (R-04)`

### Task 5: Settings and the sidebar notice

**Files:** create `src/lib/daily-backup.ts`, `src/lib/ui/DailyBackupRow.svelte`, `src/lib/ui/DailyBackupRow.svelte.test.ts`, `src/lib/ui/Sidebar.svelte.test.ts`; modify `src/lib/ui/BackupSettings.svelte`, `src/lib/ui/SettingsView.svelte`, `src/lib/ui/Sidebar.svelte`, `src/routes/+page.svelte`.

**Consumes:** `daily_status`, `choose_daily_folder`, `stop_daily_backups` and `backup:status` from Task 3.

**Produces:** `type DailyStatus = { folder: string | null; last: number | null; problem: string | null }`; `NO_DAILY`; `dailyStatus()`, `chooseDailyFolder()`, `stopDailyBackups()`, `onDailyStatus(handler)`.

- [x] **`src/lib/daily-backup.ts`:**

```ts
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';

// Where daily backups stand (R-04). Rust owns the folder and the schedule
// (src-tauri/src/daily.rs) and announces every change as `backup:status`.
export type DailyStatus = {
	/** Null while daily backups are off. */
	folder: string | null;
	/** When the last one was written. */
	last: number | null;
	/** Why the last try failed, in sentences. Null once one works. */
	problem: string | null;
};

export const NO_DAILY: DailyStatus = { folder: null, last: null, problem: null };

export const dailyStatus = () => invoke<DailyStatus>('daily_status');

/** Rust shows the picker, then backs up. Nothing changes if you cancel. */
export const chooseDailyFolder = () => invoke<void>('choose_daily_folder');

export const stopDailyBackups = () => invoke<void>('stop_daily_backups');

/** Resolves to a stop function. */
export function onDailyStatus(handler: (status: DailyStatus) => void): Promise<() => void> {
	return listen<DailyStatus>('backup:status', ({ payload }) => handler(payload));
}
```

- [x] **Failing test, `DailyBackupRow.svelte.test.ts`:**

```ts
import { expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import '../../routes/layout.css';
import { NO_DAILY, type DailyStatus } from '../daily-backup';
import DailyBackupRow from './DailyBackupRow.svelte';

const show = (status: DailyStatus) =>
	render(DailyBackupRow, { status, busy: false, onchoose: vi.fn(), onstop: vi.fn() });

it('offers only a folder while it is off', async () => {
	await show(NO_DAILY);
	await expect.element(page.getByRole('button', { name: 'Choose folder…' })).toBeVisible();
	expect(page.getByRole('button', { name: 'Turn off' }).elements()).toHaveLength(0);
});

it('says where it goes and when the last one was', async () => {
	const last = new Date(2026, 11, 2, 9, 5).getTime();
	await show({ folder: 'D:\\Backups', last, problem: null });
	await expect.element(page.getByText('D:\\Backups')).toBeVisible();
	await expect.element(page.getByText(/^Last backup .*2026/)).toBeVisible();
	await expect.element(page.getByRole('button', { name: 'Show folder' })).toBeVisible();
	await expect.element(page.getByRole('button', { name: 'Turn off' })).toBeVisible();
});

it('says what went wrong, and that it keeps trying', async () => {
	await show({ folder: 'E:\\', last: null, problem: "That folder isn't there any more." });
	await expect
		.element(page.getByText("That folder isn't there any more. Trying again every hour."))
		.toBeVisible();
	await expect.element(page.getByText('No backup yet')).toBeVisible();
});
```

- [x] Run it. Expected: fails, no such component.
- [x] **`DailyBackupRow.svelte`:**

```svelte
<script lang="ts">
	import { revealItemInDir } from '@tauri-apps/plugin-opener';
	import type { DailyStatus } from '../daily-backup';
	import Button from './Button.svelte';
	import SettingsRow from './SettingsRow.svelte';
	import CalendarCheckIcon from '~icons/mage/calendar-check';

	type Props = {
		status: DailyStatus;
		/** Another backup button is at work. */
		busy: boolean;
		/** Why choosing or turning off didn't work. */
		error?: string;
		onchoose: () => void;
		onstop: () => void;
	};

	let { status, busy, error, onchoose, onstop }: Props = $props();

	// The date in full, so it stays true while Settings is left open.
	const last = $derived(
		status.last === null
			? 'No backup yet'
			: `Last backup ${new Date(status.last).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}`
	);
</script>

<SettingsRow
	icon={CalendarCheckIcon}
	name="Daily backup"
	description="One backup a day in a folder you pick. The last 7 are kept.">
	{#snippet message()}
		{#if status.folder}
			{@const folder = status.folder}
			<span class="type-caption break-all text-ink-muted">{folder}</span>
			<span class="flex flex-wrap gap-x-2 type-caption text-ink-muted">
				<span>{last}</span>
				<button
					type="button"
					class="text-accent-ink underline underline-offset-2"
					onclick={() => void revealItemInDir(folder)}>
					Show folder
				</button>
			</span>
		{/if}
		{#if status.problem}
			<span class="type-caption text-danger">{status.problem} Trying again every hour.</span>
		{/if}
		{#if error}<span class="type-caption text-danger">{error}</span>{/if}
	{/snippet}
	{#if status.folder}
		<Button disabled={busy} onclick={onstop}>Turn off</Button>
	{/if}
	<!-- data-daily-backup: where the sidebar's notice takes you. -->
	<Button disabled={busy} data-daily-backup onclick={onchoose}>
		{status.folder ? 'Change…' : 'Choose folder…'}
	</Button>
</SettingsRow>
```

- [x] Run the test. Expected: pass.
- [x] **`BackupSettings.svelte`:** the props become `{ onrestored, daily }: { onrestored: () => void; daily: DailyStatus }`, the actions `type Action = 'export' | 'backup' | 'daily' | 'restore'`, and:

```ts
// Rust announces the new status, so success has nothing to say here.
function changeDaily(work: () => Promise<void>) {
	delete outcomes.daily;
	return run('daily', async () => {
		await work();
		return null;
	});
}
```

with this after the "Back up" row:

```svelte
<DailyBackupRow
	status={daily}
	{busy}
	error={outcomes.daily?.text}
	onchoose={() => void changeDaily(chooseDailyFolder)}
	onstop={() => void changeDaily(stopDailyBackups)} />
```

- [x] **`SettingsView.svelte`:** a `daily: DailyStatus` prop (`/** Where daily backups stand. */`), passed on as `<BackupSettings {onrestored} {daily} />`.
- [x] **Failing test, `Sidebar.svelte.test.ts`:**

```ts
import { expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import '../../routes/layout.css';
import Sidebar from './Sidebar.svelte';

async function show(collapsed: boolean, backupFailed: boolean) {
	const onbackup = vi.fn();
	const nothing = () => {};
	await render(Sidebar, {
		view: 'notes',
		collapsed,
		noteCount: 0,
		trashCount: 0,
		hotkey: 'Ctrl+Alt+KeyN',
		hotkeyWorks: true,
		update: { state: 'unknown' },
		backupFailed,
		onview: nothing,
		ontoggle: nothing,
		onnew: nothing,
		onupdate: nothing,
		onbackup,
		onhelp: nothing
	});
	return onbackup;
}

for (const collapsed of [false, true]) {
	it(`says the daily backup failed, ${collapsed ? 'collapsed' : 'open'}`, async () => {
		const onbackup = await show(collapsed, true);
		await page.getByRole('button', { name: 'Daily backup failed' }).click();
		expect(onbackup).toHaveBeenCalledOnce();
	});
}

it('says nothing while backups work', async () => {
	await show(false, false);
	expect(page.getByRole('button', { name: 'Daily backup failed' }).elements()).toHaveLength(0);
});
```

- [x] Run it. Expected: the first two fail.
- [x] **`Sidebar.svelte`:** import `ExclamationTriangleIcon from '~icons/mage/exclamation-triangle'`; add the props `backupFailed: boolean` (`/** The last daily backup didn't work. */`) and `onbackup: () => void` (`/** Opens its row in Settings, which says why. */`); and above the `{#if ready && collapsed}` block:

```svelte
{#if backupFailed && collapsed}
	<IconButton label="Daily backup failed" class="self-center" onclick={onbackup}>
		<ExclamationTriangleIcon class="size-4 text-danger" />
	</IconButton>
{:else if backupFailed}
	<Button onclick={onbackup}>
		<ExclamationTriangleIcon class="size-4 text-danger" /> Daily backup failed
	</Button>
{/if}
```

- [x] **The Dashboard page:** import from `#lib/daily-backup.ts`; `let daily: DailyStatus = $state(NO_DAILY);`; in `onMount`, `void dailyStatus().then((status) => (daily = status));`, and `onDailyStatus((status) => (daily = status))` in `stops`; `{daily}` on `SettingsView`; `backupFailed={daily.problem !== null}` and `onbackup={() => void showDailyBackup()}` on `Sidebar`; and:

```ts
// The sidebar's "Daily backup failed": its row in Settings says why. Focus
// scrolls it into view.
async function showDailyBackup() {
	showView('settings');
	await tick();
	document.querySelector<HTMLElement>('[data-daily-backup]')?.focus();
}
```

- [x] Run every test, `bun run check`, lint, svelte-autofixer on the five components.
- [x] Commit: `Settings has a Daily backup row, and the sidebar says when one failed (R-04)`

### Task 6: Docs, checks, merge

- [x] **DESIGN.md:** the icon map (`calendar-check` for Daily backup, `exclamation-triangle` for a failed one); the sidebar (the failure notice, above the update's); Settings → Backup (the row's states and copy); the text size lines (the three keys change the same setting).
- [x] **audit/DECISIONS.md:** Q-21 is built in 1.2: three keys, the app-wide setting, still no per-note size. Q-15 is built in 1.2: a folder you pick, once a day, the last 7. **docs/backlog.md:** R-03 and R-04 done in 1.2. **The roadmap:** 2B row 6 says so. **README.md:** the Settings, backup and shortcut lines.
- [x] `bun run check`, lint, `bun run test`, `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test`.
- [x] **With you, in the dev build:**
  - In a note, Ctrl+= twice, Ctrl+- and Ctrl+0: every open note changes. The number pad's + and - too. Nothing gets typed, and the window doesn't zoom.
  - The same in the Dashboard, with a note open in the pane, then with Settings open: "Note text size" moves along.
  - Settings → Daily backup → Choose folder…: within a few seconds the row says "Last backup" with the time, and the folder has one `stucky-notes-dev-daily-….json`. Show folder finds it.
  - Restore… that file: "Everything in this backup is already here."
  - Change… to a folder Windows protects, such as `C:\Windows`. The row says why it failed, and the sidebar shows "Daily backup failed", both open and collapsed. Clicking it takes you to the row.
  - Change… back to a good folder: both messages go away.
  - Quit and relaunch: the row remembers the folder and the last backup.
  - Turn off: the row goes back to "Choose folder…", and the files are still there.
- [x] Results written below; tick the tasks. Push, CI green, merge into `1.2` with `--no-ff`, push `1.2`. Then remind the owner: the code and bug audit comes before 1.2.0 (chunk 7).

## Results (2026-12-02)

- Commits on `2b-chunk-6-size-keys-backups`: the size keys (7caa27a), the backup files and schedule (b81eb52), the backup chore (933027f), the Settings row and sidebar notice (e6377b7), the docs (5709643).
- **Went as planned.** Every new test was run failing first: the size keys, the eight `daily.rs` tests against `todo!()` bodies, `listEverything`, `dayStamp`, the Daily backup row and the sidebar notice. The one test that says nothing shows while backups work passed from the start, as it should.
- Checks: `bun run check` and lint clean; 404 tests in 37 files; `cargo fmt`, clippy with `-D warnings` and 51 Rust tests pass. svelte-autofixer found no issues; its suggestions on the Dashboard and note pages predate this chunk. `capabilities.test.ts` passed without a change to `chores.json`.
- **With the owner in the dev build, all passed:** the keys in notes and the Dashboard, the first backup, Show folder, restoring the file, a folder Windows protects (the row and the sidebar, open and collapsed), recovering in a good folder, a relaunch, and Turn off.
- **Not watched in the real app:** the next day's backup, deleting the eighth file and the hourly retry. Their rules have unit tests; the timer hasn't run across a real day yet.
