# 2A chunk 6: Dashboard and Settings polish, implementation plan

> Built step by step in-session, one task at a time. Each fix gets a test that fails first, where the code can be tested.

**Goal:** The Dashboard and Settings stop feeling rough at the edges.

- Times read like a person wrote them, in your own locale.
- The keyboard works everywhere, and focus never drops to the top of the page.
- Errors and results are plain sentences.
- The small controls are easy to hit.

None of it touches a note window.

**Spec:** [the Phase 2 roadmap](2026-12-01-phase-2-roadmap.md), 2A chunk 6. Backlog rows D-27, D-31, D-32, D-33, D-35, D-39, D-40, D-41, D-42 and D-46. Their findings and the copy table are in [audit 01](../../../audit/01-design-and-ux.md) (section 5 has the copy).

**Not a ⚠ chunk.** Only the Dashboard window changes. Restoring a note from the Trash pane opens its window the way the list's Restore button already does, so no Win+D run.

**Not in this chunk:**

- The note header's labels, the tray's labels, focus rings and Contrast themes (D-34, D-43, D-47, D-20). They're chunk 7.
- Text scaling and zoom (D-38). It's R-03, in 2B chunk 7.
- The hotkey recorder's wording in the copy table ("Press the keys you want", "Save", the error lines). It isn't a chunk 6 row. It can ride along with chunk 7's labels if you want it.

## Where things stand (checked 2026-12-01)

- **D-27, times** (`src/lib/dashboard.ts`, `formatTime`):
  - Today shows `en-GB` 24-hour time whatever your locale, older dates are `en-GB` too, and nothing says what the time is.
  - `now` is set only by `load()` in `src/routes/+page.svelte`, so "today" goes stale if the Dashboard stays open.
  - The Trash rows show the deletion time with no label.
- **D-31, the Settings column** (`src/lib/ui/SettingsView.svelte`): `mx-auto max-w-140` centres it. The Notes card is left-aligned, so the title moves about 188px when you switch.
- **D-32, Settings labels:** the groups already match the audit (Appearance, New notes, Keyboard, General, Backup, About), and "New note shortcut" has its caption. Only the "Layer" row is left: a segmented On desktop / On top that reads like a graphics setting.
- **D-33, segmented** (`src/lib/ui/Segmented.svelte`): `role="radiogroup"` on plain buttons. Every option is a tab stop and the arrow keys do nothing. Also C-28's third part.
- **D-35, rows** (`src/lib/ui/NoteRow.svelte`): hover and selected are both `bg-fill`, so with the pane open two rows can look selected.
- **D-39, focus** (`src/routes/+page.svelte`):
  - Closing the pane, moving a row to the Trash, and deleting forever all leave focus on the body.
  - Escape in search clears it (the browser's `type="search"`) and closes the pane in the same keystroke, through the window's keydown handler.
  - The confirm dialog is a native `<dialog>` with `showModal()`. On Cancel it returns focus to the button that opened it, but after Delete forever that button is gone.
- **D-40, backup messages:**
  - The Rust file commands (`src-tauri/src/files.rs`) return `e.to_string()`, so you see "Access is denied. (os error 5)".
  - `parseBackup` throws "Not a Stucky Notes backup" and "Made by a newer version".
  - The restore result is "Restored: 3 added, 0 updated" (chunk 5 kept the format).
- **D-41, the slider** (`src/lib/ui/Slider.svelte`): the input is `h-1`, so only the 4px track and the thumb take a click.
- **D-42, the Trash pane** (`src/lib/ui/NotePane.svelte`): `readonly` hides the editing buttons, and typing does nothing. Nothing says why, and there's no Restore in the pane.
- **D-46, search** (`src/lib/ui/SearchInput.svelte`): `type="search"` shows the browser's own ×, which DESIGN.md's icon rule bans.
- **Tests:**
  - `dashboard.test.ts` covers `formatTime` with fixed times.
  - `backup.test.ts` covers parse and merge.
  - Components can have Chromium tests (`Dialog.svelte.test.ts` is the pattern).
  - The Dashboard page has no harness. The focus rules go in pure functions so they can be tested without one.
- **Contrast:** DESIGN.md already tunes `ink-subtle` to 4.5:1 on `fill`. The new hover at 60% of `fill` sits between `surface` and `fill`, so the timestamps still pass on it. This gets measured, not assumed.

## Decisions

Mine, small enough to state rather than ask:

- **Words in English, formats from your system.** The app is English-only, so "Just now", "5 min ago" and "Yesterday" are fixed words. Times and dates use the system locale: `toLocaleTimeString(undefined, …)`, so you get 24-hour or AM/PM as Windows has it. `formatTime` takes the locale as an optional last argument, so tests can pin it.
- **The time column:**
  - Under a minute: "Just now". Under an hour: "5 min ago".
  - Earlier today: the time ("09:05" or "9:05 AM"). Yesterday: "Yesterday".
  - This year: "12 Nov". Older: "12 Nov 2025".
  - These are the audit's steps. There's no "3 days ago": the 72px column can't hold "Deleted 3 days ago".
- **What a time means goes in the tooltip.** "Edited 29 Nov 2026, 07:29" on note rows and "Deleted 29 Nov 2026, 07:29" in the Trash, from `describeTime(verb, ms, locale?)`. The same words go in the row's `aria-description`, so screen readers hear them too. The Trash pane says "Deleted …" in its own line (D-42).
- **`now` refreshes every 60 s** while the Dashboard is visible (`document.hidden` is false), and on focus. "Just now" needs the minute, and it's one assignment a minute.
- **Settings column:** drop `mx-auto` and keep `max-w-140`, so the Settings title lines up with the Notes title (20px in from the card's edge). Checked by measuring both titles' left edges in the dev build.
- **"Layer" becomes a switch:** "Keep new notes on top", with the caption "New notes open in front of your apps". On means `defaultLayer: 'top'`. The stored setting doesn't change. A two-way choice is a switch (the audit's copy table).
- **Segmented:**
  - A roving tabindex: the checked option is 0, the others −1.
  - Left and Up go to the previous option, Right and Down to the next. Each move selects it and focuses it, and both ends wrap, as radio groups do.
  - Home and End jump to the ends.
  - Left and Right swap when the control is right-to-left (`getComputedStyle(group).direction`).
- **Rows:** hover is `bg-fill/60`. Selected keeps `bg-fill` and adds a 2px `accent` bar on the start edge (a `before:` element with `start-0`, so it flips with right-to-left text).
- **Search:**
  - The browser's × is hidden (`::-webkit-search-cancel-button`). An `IconButton` with `multiply`, "Clear search", shows while there's text. It clears the field and keeps focus in it.
  - The first Escape with text only clears it: `stopPropagation`, so the window's handler doesn't close the pane. Escape in an empty field closes the pane as now.
- **Focus after actions:**
  - Closing the pane (×, Escape) focuses the row that was open.
  - A row that leaves the list (Trash, Delete forever, Restore) hands focus to the next row, or the previous one if it was last, or the search field if the list is empty.
  - The choice is a pure function, `focusAfterRemoval(ids, removed): string | null`, in `dashboard.ts`.
  - Rows carry `data-note-id` so the page can find them after `tick()`.
  - Empty Trash focuses the search field.
  - Cancel in either dialog is left to `<dialog>`, which already returns focus.
- **Plain backup messages, in Rust:** `files.rs` gets `fn plain(error: &io::Error, doing: Doing) -> String`, unit-tested by `ErrorKind`:

  | Failure                         | Message                                                          |
  | ------------------------------- | ---------------------------------------------------------------- |
  | Permission denied, saving       | "Stucky Notes can't save to that folder. Pick another one."      |
  | Permission denied, opening      | "Stucky Notes can't open that file."                             |
  | Disk full (`StorageFull`)       | "The disk is full. Free up some space or pick another drive."    |
  | In use (Windows error 32 or 33) | "Another app has that file open. Close it, then try again."      |
  | Not found                       | "That file isn't there any more."                                |
  | Not UTF-8 (`InvalidData`)       | "That file isn't a Stucky Notes backup."                         |
  | Anything else                   | "Something went wrong: " plus the OS's words, as the last resort |

  Rust is where the `ErrorKind` is. By the time the page sees the error, it's only a string.

- **Results and copy, from the audit's section 5:**
  - The restore result comes from `restoreSummary({ added, updated, skipped, unopened })` in `backup.ts`: "Added 3 notes.", "Added 3 notes and updated 1.", "Updated 1 note.", plus " 1 couldn't be read." and " 1 couldn't be opened." Zero parts are dropped.
  - `parseBackup` throws "That file isn't a Stucky Notes backup." and "This backup is from a newer Stucky Notes. Update the app, then try again."
  - The three Backup descriptions take the table's wording.
  - The restore dialog keeps its counts, which the table's version drops: "3 notes will be added, and 1 you already have will be updated to the backup's newer copy. Nothing is deleted."
  - The export and backup results ("Exported 3 notes", "Backed up 11 notes") have no zero parts and stay.
- **The slider:** the input becomes 20px tall with a transparent background. The 4px track (fill, sunken shadow, hairline) moves to `::-webkit-slider-runnable-track`, and the 16px thumb gets `margin-top: -6px` to stay centred. WebView2 is Chromium, so the WebKit pseudo-elements are all it needs.
- **The Trash pane** gets a strip under its header:
  - "In the Trash. Restore it to edit."
  - "Deleted 29 Nov 2026" in caption ink.
  - A Restore button that calls the page's existing `restore(note)`. The note then leaves the Trash, the pane closes with it, and focus follows the rule above.
- **DESIGN.md** follows each change: the segmented keys and its use list (On desktop / On top goes), the row's hover and selected states, the slider's hit area, the search clear button, and the Settings column.

## Architecture

- `src/lib/dashboard.ts`:
  - `formatTime(ms, now, locale?)` with the steps above.
  - `describeTime(verb: 'Edited' | 'Deleted', ms, locale?)`.
  - `focusAfterRemoval(ids: string[], removed: string): string | null`.
- `src/lib/ui/NoteRow.svelte`: the new hover and selected classes, `data-note-id`, and the time's `title` and the row's `aria-description`.
- `src/routes/+page.svelte`:
  - The 60 s `now` timer.
  - `focusRow(id)` and `focusSearch()` after `tick()`.
  - The calls after closing, trashing, deleting, restoring and emptying.
- `src/lib/ui/SearchInput.svelte`: the clear button and the Escape rule.
- `src/lib/ui/Segmented.svelte`: the roving tabindex and keys.
- `src/lib/ui/SettingsView.svelte`: the column, and the Layer row as a `Switch`.
- `src/lib/ui/Slider.svelte`: the taller input and the track pseudo-element.
- `src/lib/ui/NotePane.svelte`: the Trash strip, and a new `onuntrash` prop shown only when `readonly`.
- `src/lib/backup.ts`: `restoreSummary` and the two new error sentences. `src/lib/ui/BackupSettings.svelte` uses them and takes the new copy.
- `src-tauri/src/files.rs`: `plain()`, a `Doing` enum (`Save`, `Open`), and every `map_err(|e| e.to_string())` on a file operation goes through it. The picker's own errors (`into_path`) keep their text.

## Tasks

- [x] **Times (D-27).** Failing tests first, in `dashboard.test.ts`, with fixed `now` values and both `en-GB` and `en-US`:
  - "Just now" at 0 and 59 s. "1 min ago" and "59 min ago".
  - Earlier today: "09:05" in en-GB, "9:05 AM" in en-US.
  - "Yesterday" across midnight. "12 Nov" this year, "12 Nov 2025" before.
  - `describeTime('Deleted', …)` reads "Deleted 29 Nov 2026, 07:29" in en-GB.
  - Then the functions, the row's tooltip and description, and the 60 s timer. In the dev build: a note edited now shows "Just now", then "1 min ago" a minute later without a reload.
- [x] **Rows and search (D-35, D-46, the Escape part of D-39).** Failing Chromium tests first, in `SearchInput.svelte.test.ts`:
  - Escape with text clears it, and a keydown listener on `window` doesn't see it.
  - Escape when it's empty reaches `window`.
  - "Clear search" appears only with text, and clicking it empties the field and leaves focus in it.
  - Then the component changes, and the row classes. In the dev build, with the pane open: hover another row, and only the selected one has the bar. Measure `ink-subtle` against the hover colour in both themes.
- [x] **Segmented, Settings and the slider (D-33, D-31, D-32, D-41).** Failing Chromium tests first, in `Segmented.svelte.test.ts`:
  - One tab stop, on the checked option.
  - Right selects and focuses the next option and wraps at the end. Left does the reverse. Home and End jump.
  - With `dir="rtl"`, Right goes to the previous option.
  - In `Slider.svelte.test.ts`, the input is at least 20px tall.
  - Then the components, the Settings column, the Layer switch, and DESIGN.md. In the dev build: Tab through Settings (one stop per control), arrow through Theme, and the Notes and Settings titles line up. A click 8px above the slider's track moves it.
- [x] **Focus after actions, and the Trash pane (D-39, D-42).** Failing tests first:
  - `focusAfterRemoval`, in `dashboard.test.ts`: the next id, the previous one when the last goes, null when it was the only one, and null for an id that isn't in the list.
  - In `NotePane`'s new `NotePane.svelte.test.ts`: read-only shows the Trash line, the deletion date and Restore, and Restore calls `onuntrash`. An editable pane shows none of it.
  - Then the page wiring. In the dev build, using only the keyboard:
    - Open a row, then Escape: focus is back on that row.
    - Trash a row from its button: focus moves to the next row.
    - Delete forever in the Trash: focus moves to the next row.
    - Restore from the Trash pane: the note goes back, and focus lands on the next Trash row.
- [x] **Backup messages (D-40).** Failing tests first:
  - In `files.rs`, `plain()` for each `ErrorKind` in the table, for both saving and opening, and Windows error 32 as "in use".
  - In `backup.test.ts`, `restoreSummary` for added only, updated only, both, and with skipped and unopened. Also the two new parse errors.
  - Then the commands use `plain()`, and `BackupSettings.svelte` uses `restoreSummary` and the new copy. In the dev build: restore the chunk 5 test backup (it reads "Updated 1 note."), and back up into a folder Windows won't let you write to (`C:\Windows`), which gives the plain sentence.
- [x] **Checks.**
  - `bun run check`, lint, `bun run test`, `cargo fmt --check`, `cargo clippy --all-targets -D warnings`, `cargo test`, and svelte-autofixer on every changed component.
  - The Dashboard and Settings in light and dark, at full width and narrow (compact rows), with screenshots.
  - Then push, CI green, merge into `1.2` locally, push `1.2`.

## Results (2026-12-01)

- **Checks:** `bun run check`, lint, `bun run test` (273 tests), `cargo fmt --check`, `cargo clippy --all-targets -D warnings` and `cargo test` all pass. svelte-autofixer finds no issues in the changed components. Its suggestions are left alone: `bind:this` in SearchInput (the page focuses the input) and Segmented (it reads the group's direction), and the page's existing `hotkeyTaken` effect.
- **`ink-subtle` on the row colours** (the time column):

  | Theme | Surface | Hover (`fill/60`) | Selected (`fill`) |
  | ----- | ------- | ----------------- | ----------------- |
  | Light | 5.73    | 5.20              | 4.86              |
  | Dark  | 4.98    | 4.79              | 4.66              |

- **Found in the dev build, fixed here:**
  - The Dashboard rows had no focus ring. Tailwind v4's `outline-none` sets the style to none, so `focus-visible:outline-2` drew nothing until `focus-visible:outline-solid` was added. This was already the case before this chunk. Rows now show the marigold ring.
  - The Settings title sat 8px left of the Notes title and 9px higher. It was given the Notes header's box, 64px tall and 20px in.
- **D-31 rolled back.** The owner found the left-aligned Settings column looked worse than centred. Settings is centred again, as before this chunk, and D-31 is discarded ([decisions](../../../audit/DECISIONS.md)). The Layer switch (D-32) stays.
- **Dev build, dark and light, full width and narrow:**
  - Times read "41 min ago" and moved to "42 min ago" without a reload. Older rows show the clock time ("7:25 pm") and "Yesterday".
  - With the pane open, only the selected row has the bar. Hover is lighter than selected in both themes. It's faint, most of all in light theme (`#ececef` at 60% over white); worth a look by eye.
  - Search shows one ×, ours, and no browser one. With the pane open, Escape in search clears the text and leaves the pane open. With the pane open the field folds to an icon and Ctrl+F opens it.
  - Settings: one Tab stop per control. Left from Dark picks and focuses Light; the next Tab goes to the checked "Small". "Keep new notes on top" is a switch.
  - A click just above the slider's track moves it (90% to 55%).
  - Focus: Escape on the pane goes back to the row. Moving a row to the Trash puts focus on the next row, and Delete forever does the same in the Trash. Restoring from the Trash pane brings the note back and opens its window, which takes the focus, so the Dashboard's own focus move can't be seen there.
  - The Trash pane strip reads "In the Trash. Restore it to edit." with the deletion time and a Restore button that works.
  - Restoring from a file that isn't a backup (`package.json`) shows "That file isn't a Stucky Notes backup."
  - Backing up into `C:\Windows` never reaches the app. Windows' own save picker refuses the folder first and offers your user folder. The Rust tests cover `plain()`'s sentences.
  - Not redone here: restoring the chunk 5 backup to read "Updated 1 note." `restoreSummary`'s tests cover the wording.
