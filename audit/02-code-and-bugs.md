# Code and bugs audit (1.0.0, commit 96970f6)

Scope: every source file under `src/` and `src-tauri/`, the capabilities, `tauri.conf.json`, the migration, and the release workflow, read against README, DESIGN, `docs/wayfinder/map.md` and the behaviour-details, dashboard-editing and note-lifecycle tickets. The app was not launched (another dev build was running). Unless a finding says otherwise, **Verified** means one of three things: traced through this repo's code and the dependency sources in `~/.cargo/registry`, reproduced in a scratch probe, or confirmed by the coordinator in the running app. **Suspected** means the code points that way but the outcome depends on runtime behaviour I couldn't observe.

Links are relative to this folder. Findings that could affect Win+D, or whose fix touches it, carry a **Win+D** line.

## Summary

| ID        | Severity | Title                                                                                         | Status                        | Win+D          |
| --------- | -------- | --------------------------------------------------------------------------------------------- | ----------------------------- | -------------- |
| C-01      | High     | Downloaded updates sit in the tray menu and are never installed otherwise                     | Verified                      | Indirect       |
| C-02      | Medium   | Typing is lost when you switch between the Dashboard pane and the same note's window          | Verified (trace)              |                |
| C-03      | Medium   | Notes are shown and focused before the page listens, so the page thinks they're unfocused     | Verified                      | Fix touches it |
| C-04      | Medium   | Alt+F4 on a note destroys it without hiding or saving                                         | Suspected                     |                |
| C-05      | Medium   | The kind toggle wipes ticks and blank lines in one click, with no undo                        | Verified (running app)        |                |
| C-06      | Medium   | Editor: Ctrl+Z can't undo structural edits; Delete, Ctrl+A and Ctrl+X misbehave               | Verified (running app + code) |                |
| C-07      | Medium   | `updated_at` moves on every drag, so "Edited" times, sort order and restore are wrong         | Verified (probe)              |                |
| C-08      | Medium   | Release builds log nothing, anywhere                                                          | Verified                      | Indirect       |
| C-09      | Medium   | Ctrl+click on a link in the Dashboard pane does nothing (missing permission)                  | Verified                      |                |
| C-10      | Medium   | Tab is trapped in the note rows, so the header buttons can't be reached by keyboard           | Verified                      |                |
| C-11      | Medium   | The default Ctrl+Alt+N blocks AltGr+N (ñ, ń) system-wide                                      | Suspected (strong)            |                |
| C-12      | Low      | One failing note aborts the launch/show-all/restore loops; backup ids aren't checked          | Verified (probe)              |                |
| C-13      | Low      | Two quick `open_note` calls for one note race, and the second fails                           | Verified (trace)              |                |
| C-14      | Low      | If the note page's setup throws, a hidden WebView is left behind                              | Verified (trace)              |                |
| C-15      | Low      | Quit/Restart waits a fixed 500 ms with no acknowledgement; the Dashboard isn't asked to save  | Verified                      |                |
| C-16      | Low      | A failed install leaves a dead tray item; checks stop after one download; no timeout          | Verified                      |                |
| C-17      | Low      | Autostart can show "on" while pointing at a stale exe                                         | Verified (crate source)       |                |
| C-18      | Low      | No IME composition guard on Enter/Backspace                                                   | Suspected                     |                |
| C-19      | Low      | A text line starting with two spaces turns into an indented row on reload                     | Verified (probe)              |                |
| C-20      | Low      | CRLF and `- [X]` lines aren't parsed; pasting a Markdown checklist doubles the boxes          | Verified (probe)              |                |
| C-21      | Low      | Drag-and-drop text bypasses the row model; an image paste deletes the selection               | Suspected                     |                |
| C-22      | Low      | `csp: null` plus raw SQL in every window: any injected script owns the database and disk      | Verified (config)             |                |
| C-23      | Low      | WebView2's browser keys and context menu are live (F5 reload, Ctrl+P, Back)                   | Verified                      |                |
| C-24      | Low      | The Win+D watcher does a store lookup and an unbounded z-order walk 4 times a second, forever | Verified                      | Yes            |
| C-25      | Low      | Notes that never get focus stay at normal memory priority                                     | Suspected                     |                |
| C-26      | Low      | Release workflow: unpinned actions next to the signing key, no Rust checks in CI              | Verified                      |                |
| C-27      | Low      | Restore applies a merge computed before the confirm, one row at a time                        | Verified (trace)              |                |
| C-28      | Low      | Accessibility basics: unnamed textboxes, dialog label, radiogroup keys                        | Verified                      |                |
| N-01…N-12 | Nit      | See [Nits](#nits)                                                                             |                               |                |

**Counts:** 0 Blocker, 1 High, 10 Medium, 17 Low, 12 Nits.

No finding corrupts the database or loses notes that are already saved. Saves go through SQLite with `synchronous=FULL`, shutdown closes the pools, and the delete paths only touch trashed rows. The losses are all unsaved text (C-02, C-04, C-23), content changed by one click (C-05), or metadata (C-07).

## What to fix before 1.0

The 1.0.0 commit exists, but if the build isn't public yet, these are the ones worth doing first. Items 1 and 2 get frozen into every installed copy: whatever update and logging behaviour 1.0.0 ships with is what you'll have to work with when a Windows update breaks Win+D.

1. **C-01**: install a pending update on Quit, and tell the user one is ready (toast, Dashboard banner, or tray tooltip).
2. **C-08**: turn on the log plugin in release builds, writing a rotated file at Warn level.
3. **C-09**: add `opener:allow-open-url` to the main window's capability (a one-line JSON change).
4. **C-05**: put a confirm or an undo on the kind toggle whenever ticks or blank lines would be lost.
5. **C-04**: add `onCloseRequested` → `hide()` on the note page (5 lines).
6. **C-03**: read `isFocused()` after the listeners are attached, every time, not only for `?focus`. Re-test Win+D afterwards.
7. **C-10**, plus the two-line parts of **C-06** (Delete at end of row, `event.code === 'KeyX'`).
8. **C-02**: re-read the note when its window gains focus, if it has no pending edit.

Everything else can wait for 1.0.x.

---

## High

### C-01 (High): Downloaded updates sit in the tray menu and are never installed otherwise

[updates.rs:13](../src-tauri/src/updates.rs:13), [updates.rs:23](../src-tauri/src/updates.rs:23), [updates.rs:39](../src-tauri/src/updates.rs:39), [tray.rs:37](../src-tauri/src/tray.rs:37), [tray.rs:58](../src-tauri/src/tray.rs:58), [tray.rs:82](../src-tauri/src/tray.rs:82)

**Scenario.** You publish 1.0.1. Within 6 hours each running copy downloads it (the signature is checked) and quietly adds "Restart to update to 1.0.1" to the top of the tray menu. Nothing else changes: no notification, no badge, no tooltip, nothing in the Dashboard. A user who never right-clicks the tray icon (most users of a tray app) stays on 1.0.0 indefinitely. When they Quit, or Windows shuts down, the downloaded bytes are dropped. The next launch downloads them again and waits again. The check loop also returns after the first successful download (`Ok(true) => return`), so a copy holding 1.0.1 never hears about 1.0.2 until it restarts.

**Why it matters.** Win+D survival depends on undocumented Explorer layout (`docs/research/show-desktop.md`). When a Windows update breaks it, the fix has to reach users within days. As things stand, most users will never install it. And because 1.0.0's update flow is the path every later update has to travel, a 1.0.1 can't fix it for anyone who doesn't take 1.0.1.

**Fix.**

- On Quit with an update pending, save, then install without relaunching:
  ```rust
  // tray.rs "quit"
  notes::save_all(&app);
  if let Some((update, bytes)) = updates::take_pending(&app) {
      let _ = update.install(bytes); // Windows: runs NSIS /P and exits the process
  }
  app.exit(0);
  ```
  Build the updater with `app.updater_builder().restart_after_install(false).build()` for this path, so quitting doesn't relaunch the app.
- Tell the user an update is ready: a notification (`tauri-plugin-notification`), a line in the Dashboard sidebar, or at least `tray.set_tooltip("Stucky Notes – update ready")`.
- Keep checking after a download. If a newer version turns up, replace the pending one.

**Verified.** Code trace; `update.install` on Windows calls `ShellExecuteW` and then `std::process::exit(0)` (tauri-plugin-updater 2.14.1).
**Win+D:** none of this touches the watcher, but it decides how fast a Win+D fix reaches users.

---

## Medium

### C-02 (Medium): Typing is lost when you switch between the Dashboard pane and the same note's window

[dashboard:238](../src/routes/+page.svelte:238), [dashboard:245](../src/routes/+page.svelte:245), [note page:166](../src/routes/note/[id]/+page.svelte:166), [note page:172](../src/routes/note/[id]/+page.svelte:172), [note-window.ts:32](../src/lib/note-window.ts:32)

**Scenario.** You type into note A in the Dashboard pane, then click note A's own window on the desktop. The Dashboard blurs and calls `saveContent.flush()`, which saves asynchronously and then emits `note:changed`. By the time that event reaches the note window, the window is already focused (`focused = true`), so `onNoteChanged` skips the reload (`!focused`). The window still shows the old text. Your next keystroke there saves the window's full content, which overwrites what the Dashboard just wrote. The same thing happens in the other direction (note window to Dashboard pane; the Dashboard only bumps `revision` when `!focused`).

**What's lost.** It's more than "300 ms". `debounce` restarts its timer on every keystroke, so the pending text is everything you typed since your last pause of 300 ms or more. For a steady typist, that can be the whole sentence.

**Why.** The rule "the focused window edits" assumes the hand-over arrives before focus changes. Here it arrives after.

**Fix (pick one).**

- When focus arrives and there's no pending local edit, re-read the note: `if (payload && !saveContent.pending()) await reload()`. This needs a `pending()` method on `Debounced`.
- Or carry the content in the event (`announceChange(id, { content })`). The receiver then applies it if it has no pending edit of its own, even while focused.
- Longer term: optimistic writes (`UPDATE … WHERE id=$1 AND updated_at=$expected`), reloading on conflict.

**Verified** by trace (event order: blur flush, then async SQL, then emit; the focus event isn't delayed). Not reproduced in the app.

### C-03 (Medium): Notes are shown and focused before the page listens, so the page thinks they're unfocused

[notes.rs:129](../src-tauri/src/notes.rs:129), [note page:152](../src/routes/note/[id]/+page.svelte:152), [note page:166](../src/routes/note/[id]/+page.svelte:166), [note page:184](../src/routes/note/[id]/+page.svelte:184), [note page:86](../src/routes/note/[id]/+page.svelte:86), [notes.rs:93](../src-tauri/src/notes.rs:93)

**Scenario.** In `set_note_layer`, `window.show()` maps to tao's `SW_SHOW`, which activates the window, because note windows aren't built with `.focused(false)`. `setNoteLayer` runs at line 152, but `onFocusChanged` is only attached at line 166. The comment at 186–189 recognises this, but only the `wantsFocus` path reads `isFocused()`. On launch, Show all notes, a restore from the Trash, or a restore from a backup, the last window shown takes focus while its page holds `focused = false`. As a result:

- The first drag of that note doesn't count as "by you" (`byYou = focused && !movedByApp`), so its home isn't updated. At the next launch or monitor change, the note jumps back to its old home.
- The header buttons stay faded and the opacity setting still applies while you type in it.
- Restoring a note from the Trash takes focus away from the Dashboard you're using.

**Fix.**

```ts
// after all listeners are attached, for every note:
focused = await appWindow.isFocused();
if (focused && note.layer === 'desktop') await setNoteRaised(true);
```

Also build note windows that aren't meant to take focus with `.focused(false)`, so `show()` becomes `SW_SHOWNOACTIVATE`. That needs a `focus` flag passed through to `build_note_window`; `?new` and `?focus` keep activating.

**Verified** (tao `set_visible` → `SW_SHOW` unless `focused(false)`; the owner's own comment describes the same effect).
**Win+D:** this changes what is focused when notes appear, and `set_note_raised`'s early return depends on focus. Re-test Win+D with a desktop note, a pinned note, and the note you just typed in, both right after launch and right after Show all.

### C-04 (Medium): Alt+F4 on a note destroys it without hiding or saving

[note page:245](../src/routes/note/[id]/+page.svelte:245), [note page:138](../src/routes/note/[id]/+page.svelte:138)

**Scenario.** A note is focused and you press Alt+F4, or Alt+Space → Close. Notes are frameless and hidden from Alt+Tab, but they're still normal top-level windows, so Windows sends `WM_CLOSE`. Nothing calls `onCloseRequested`, so Tauri destroys the window. `hide()` never runs, so `visible` stays 1, pending text is dropped, and no `note:changed` is sent. The Dashboard still says the note is visible, and its Hide/Show toggle is now out of step. The note comes back at next launch or with Show all notes.

**Fix.**

```ts
await appWindow.onCloseRequested((event) => {
	event.preventDefault();
	void hide();
});
```

**Suspected.** Tauri's default close behaviour is verified; whether WebView2 runs the blur-flush before teardown is the open question, and even if it does, `visible` stays wrong.

### C-05 (Medium): The kind toggle wipes ticks and blank lines in one click, with no undo

[rows.ts:40](../src/lib/rows.ts:40), [rows.ts:44](../src/lib/rows.ts:44), [rows.ts:33](../src/lib/rows.ts:33), [note page:216](../src/routes/note/[id]/+page.svelte:216), [note page:282](../src/routes/note/[id]/+page.svelte:282), [dashboard:159](../src/routes/+page.svelte:159), [NotePane.svelte:34](../src/lib/ui/NotePane.svelte:34)

**Scenario.** The left button in the note header switches kind immediately and saves.

- Checklist → text → checklist: `serializeRows(…, 'text')` drops `done`, and the way back sets `done: false` (line 44). `- [x] Milk` returns as `- [ ] Milk`, so every tick is gone.
- Text → checklist: blank lines are filtered out (line 44) and the first row's indent is cleared. Going back to text doesn't restore them.
  The button sits at the top-left of the drag region, where a misclick is easy. There's no confirm and no undo, and the converted content replaces the original in the same write.

**Why.** It's permanent data change from one accidental click. The content-format ticket accepts lossy conversion as a design choice, but not that it can't be undone.

**Fix.** Keep the pre-toggle content and offer an undo for a few seconds. Or ask first when the conversion would lose anything:

```ts
const lossy = convertContent(convertContent(c, from, to), to, from) !== c;
if (lossy && !(await confirm('Switching drops ticks/blank lines. Continue?'))) return;
```

**Verified** (coordinator, running app; also my probe: `"Groceries\n\nMilk\n\n\nBread"` → checklist → text = `"Groceries\nMilk\nBread"`).

### C-06 (Medium): Editor: Ctrl+Z can't undo structural edits; Delete, Ctrl+A and Ctrl+X misbehave

[RowEditor.svelte:69](../src/lib/editor/RowEditor.svelte:69), [RowEditor.svelte:97](../src/lib/editor/RowEditor.svelte:97), [RowEditor.svelte:108](../src/lib/editor/RowEditor.svelte:108), [RowEditor.svelte:119](../src/lib/editor/RowEditor.svelte:119), [RowEditor.svelte:139](../src/lib/editor/RowEditor.svelte:139), [RowEditor.svelte:252](../src/lib/editor/RowEditor.svelte:252)

Each row is its own `contenteditable` span, and every structural edit replaces `rows` from script, so the browser's undo stack never records it. Confirmed in the running app by the coordinator:

- **Ctrl+Z can't undo a Backspace merge.** By the same mechanism (`apply()` → `rows = edit.rows`), it also can't undo Enter (split), Tab/Shift+Tab, the Ctrl+X line cut, or a **paste** (`onpaste` calls `preventDefault()` and goes through `insertText`). Pasting over a selection by mistake can't be undone.
- **Delete at the end of a row does nothing.** There is no `Delete` branch, and the browser can't join two separate spans.
- **Ctrl+A selects only the current row**, because the selection is confined to the focused editable span.
- **The Ctrl+X line cut tests `event.key === 'x'`** (line 108). With Caps Lock on, `key` is `'X'`; on a Cyrillic, Greek or Hebrew layout it's that layout's letter. In both cases the branch is skipped, and the native cut of an empty selection does nothing.

**Fix.**

- Delete: `else if (event.key === 'Delete' && collapsed && start === row.text.length && i < rows.length - 1) { event.preventDefault(); void apply(mergeWithPrevious(rows, i + 1)); }`
- Ctrl+X: test `event.code === 'KeyX'` (layout-independent) instead of `event.key`.
- Undo: keep a small history of `{ rows, focus }` snapshots in RowEditor. Push one before each `apply()` and before each burst of typing (coalesce by time). Handle Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z yourself, with `preventDefault`.
- Ctrl+A: on the first press inside a row, let it select the row. On a second press, or always, select across the list (`range.selectNodeContents(list)`) and make Backspace/Delete/cut/copy handle a selection that spans several rows. The cheaper option is to document "one row" as the behaviour.

**Verified.**

### C-07 (Medium): `updated_at` moves on every drag, so "Edited" times, sort order and restore are wrong

[notes.ts:155](../src/lib/notes.ts:155), [notes.ts:164](../src/lib/notes.ts:164), [note page:90](../src/routes/note/[id]/+page.svelte:90), [note page:161](../src/routes/note/[id]/+page.svelte:161), [backup.ts:124](../src/lib/backup.ts:124)

**Scenario.** `updateNote` sets `updated_at` on every write, including geometry. So dragging a note, a monitor-change rescue, Show all notes, and Hide/Show all mark the note as "just edited". The Dashboard sorts by `updated_at DESC`, so the list reshuffles every time you nudge a note, and the time shown is the last move, not the last edit. Restore uses "newer `updatedAt` wins" (backup.ts:124). Suppose you back up on Monday after writing new text, and on Tuesday a different copy of the database (another PC, or an older install) only had the note dragged. That drag beats the Monday edit. My probe: an app copy dragged at t=3000 against a backup edited at t=2000 gave `unchanged: 1`, so the edit is not restored.

**Fix.** Give geometry writes a flag that leaves `updated_at` alone (`updateNote(db, id, rect, { touch: false })`). Or add `edited_at` in migration 0002, written only by content, kind and colour changes, and sort and merge on that. While you're there, make restore a single atomic statement: `INSERT … ON CONFLICT(id) DO UPDATE … WHERE excluded.updated_at > notes.updated_at`.

**Verified** (probe `C:\Users\jamal\AppData\Local\Temp\claude\1939a52c000c617d\e7b32933-0900-439b-8e55-8237aa5b4fac\scratchpad\rows-probe.ts`, case 6).

### C-08 (Medium): Release builds log nothing, anywhere

[lib.rs:78](../src-tauri/src/lib.rs:78), [lib.rs:105](../src-tauri/src/lib.rs:105), [note page:261](../src/routes/note/[id]/+page.svelte:261)

**Scenario.** `tauri_plugin_log` is only registered `if cfg!(debug_assertions)`. In the installed app, every `log::warn!` goes nowhere: Show Desktop helper failures, a missing foreground hook, failed note opens, failed update checks and installs. Each `void promise` on the JS side, including failed saves, is an unhandled rejection that nobody sees. A failure while building the app (`.expect(...)` at lib.rs:105) kills it silently: the tray icon never appears and there's no dialog. When a user reports "Win+D stopped working" or "my note didn't save", you'll have nothing to go on.

**Fix.**

```rust
app.handle().plugin(
  tauri_plugin_log::Builder::default()
    .level(if cfg!(debug_assertions) { LevelFilter::Info } else { LevelFilter::Warn })
    .target(Target::new(TargetKind::LogDir { file_name: None }))
    .max_file_size(1_000_000)
    .rotation_strategy(RotationStrategy::KeepOne)
    .build(),
)?;
```

Also add `window.addEventListener('unhandledrejection', e => warn(String(e.reason)))` in the root layout, a `std::panic::set_hook` that logs, a `MessageBoxW` if building fails, and "Open log folder" in Settings.

**Verified.**
**Win+D:** this is how you'd find out the watcher broke in the field.

### C-09 (Medium): Ctrl+click on a link in the Dashboard pane does nothing (missing permission)

[default.json:6](../src-tauri/capabilities/default.json:6), [notes.json:16](../src-tauri/capabilities/notes.json:16), [RowEditor.svelte:204](../src/lib/editor/RowEditor.svelte:204), [RowEditor.svelte:215](../src/lib/editor/RowEditor.svelte:215)

**Scenario.** The Dashboard pane uses the same RowEditor, so hovering a link shows "Ctrl+click to open". The main window's capability grants only `opener:allow-reveal-item-in-dir`, so `openUrl` is rejected. The rejection is `void`ed, and nothing happens. Note windows work because `notes.json` has `opener:default`.

**Fix.** Add the URL permission to `default.json`:

```json
{ "identifier": "opener:allow-open-url", "allow": [{ "url": "https://*" }, { "url": "http://*" }] }
```

**Verified** (capability files; `opener:default` = open-url + reveal + default URL schemes).

### C-10 (Medium): Tab is trapped in the note rows, so the header buttons can't be reached by keyboard

[RowEditor.svelte:116](../src/lib/editor/RowEditor.svelte:116)

**Scenario.** Tab and Shift+Tab always call `preventDefault()`, even when `indentRow`/`outdentRow` return `null` (the first row, a row already indented, a text note at top level). Keyboard users can't get from the text to hide, pin, colour or the menu, or out of the Dashboard pane. There's no Escape way out either (in the Dashboard, Esc closes the whole pane).

**Fix.**

```ts
} else if (event.key === 'Tab') {
  const edit = event.shiftKey ? outdentRow(rows, i, start) : indentRow(rows, i, start);
  if (edit) { event.preventDefault(); void apply(edit); }
}
```

Optionally, Esc blurs the row to the article.

**Verified.**

### C-11 (Medium): The default Ctrl+Alt+N blocks AltGr+N (ñ, ń) system-wide

[hotkey.rs:9](../src-tauri/src/hotkey.rs:9), [hotkey.ts:29](../src/lib/hotkey.ts:29)

**Scenario.** Windows reports AltGr as Ctrl+Alt. `RegisterHotKey(Ctrl+Alt+N)` therefore catches AltGr+N in every app. On US-International that's ñ; on Polish (Programmer) it's ń. A Spanish- or Polish-speaking user installs the app and can no longer type that letter anywhere, and gets a new note each time they try. The comment in hotkey.ts already describes this situation, but for the recorder, not the default.

**Fix.** At first run (and when a hotkey is saved), check whether Ctrl+Alt+key types a character on the active layout: `VkKeyScanExW` / `ToUnicodeEx` with Ctrl and Alt down. If it does, pick another default (for example Ctrl+Shift+Alt+N, or Win+Shift+N) and warn in Settings: "This shortcut types ñ on your keyboard".

**Suspected (strong).** This is how Windows treats AltGr; I didn't test it on a non-US layout.

---

## Low

### C-12 (Low): One failing note aborts the launch/show-all/restore loops; backup ids aren't checked

[chore page:22](../src/routes/chore/[name]/+page.svelte:22), [BackupSettings.svelte:109](../src/lib/ui/BackupSettings.svelte:109), [backup.ts:60](../src/lib/backup.ts:60)

**Scenario.** The restore chore opens visible notes one at a time with `await` in a loop inside `try/finally`. If one `openNoteWindow` rejects, every later note stays closed at launch. The loop still destroys its window, so nothing is reported. One way to trigger it: a backup that holds an id which isn't a valid window label. `readNote` only checks that the id is a non-empty string (the probe accepted `"has space.v2"`). Tauri then returns `InvalidWindowLabel` for `note-has space.v2`, on every launch from then on.

**Fix.** Wrap each open in its own try/catch, and validate ids in `readNote`: `/^[A-Za-z0-9_-]{1,64}$/.test(n.id)`.

**Verified** (probe case 7, plus Tauri's label validation).

### C-13 (Low): Two quick `open_note` calls for one note race, and the second fails

[notes.rs:24](../src-tauri/src/notes.rs:24), [dashboard:178](../src/routes/+page.svelte:178)

`open_note` is async: it checks `get_webview_window`, and if there's none, it builds one. Two calls in quick succession (double-clicking Show in the Dashboard, or Show all while a Trash restore is running) can both see no window, and the second build fails with "a window with label … already exists". In `toggleVisible`, that rejection skips `announceChange` and `load()`, so the list goes stale. **Fix:** keep a `Mutex<HashSet<String>>` of labels being built (return Ok if the label is in it), or treat "already exists" as success. Disable the button while it's busy. **Verified (trace).** **Win+D:** `open_note`'s show/set_focus path is the one C-03 changes, so test both together.

### C-14 (Low): If the note page's setup throws, a hidden WebView is left behind

[note page:138](../src/routes/note/[id]/+page.svelte:138), [note page:261](../src/routes/note/[id]/+page.svelte:261)

`onMount(() => void setUp())` has no catch. If `getNote`, `createAtCursor` (a store or monitor error), `moveTo` or `setNoteLayer` throws, the window stays hidden, using about 30–60 MB, until the app quits. For `?new` the hotkey then appears to do nothing. A later `open_note` for that id finds the window and `show()`s a transparent, empty one. **Fix:** `try { … } catch (e) { log; await appWindow.destroy(); }`. **Verified (trace);** the trigger is rare.

### C-15 (Low): Quit/Restart waits a fixed 500 ms with no acknowledgement; the Dashboard isn't asked to save

[notes.rs:164](../src-tauri/src/notes.rs:164), [tray.rs:82](../src-tauri/src/tray.rs:82), [dashboard:231](../src/routes/+page.svelte:231)

`save_all` emits `app:before-exit` and then sleeps 500 ms, whatever happens. A slow disk or many open notes can take longer. The Dashboard has no `app:before-exit` listener, so a draft in the pane relies on the blur-flush, which runs because opening the tray menu blurs the Dashboard. The update path exits via `process::exit`, so `RunEvent::Exit` cleanup is skipped and the tray icon can linger until you hover over it. **Fix:** each window replies `app:saved`; Rust waits for all of them, up to 2 s. Add the listener to the Dashboard. **Verified;** the blur flush mostly covers it in practice.

### C-16 (Low): A failed install leaves a dead tray item; checks stop after one download; no timeout

[updates.rs:52](../src-tauri/src/updates.rs:52), [updates.rs:65](../src-tauri/src/updates.rs:65), [updates.rs:39](../src-tauri/src/updates.rs:39)

`install` takes the pending update out of the mutex before installing. If `update.install` fails (the user declines UAC, or AV quarantines the installer), the error is only logged (and release builds don't log, see C-08). The tray item stays, and clicking it does nothing, because `Pending` is now empty. `update.download` has no timeout, so a stalled connection blocks the check thread forever. **Fix:** put the update back on error, show the error, and set `.timeout(Duration::from_secs(120))` on the updater builder. **Verified.**

### C-17 (Low): Autostart can show "on" while pointing at a stale exe

[lib.rs:41](../src-tauri/src/lib.rs:41), [welcome page:48](../src/routes/welcome/+page.svelte:48)

The `auto-launch` crate (0.6) writes HKCU `…\Run\Stucky Notes` = the current exe path, unquoted. `is_enabled` only checks that the value exists, not where it points. Dev and installed builds share the value name, so the last one to call `enable()` wins: a dev build can leave it pointing at `target\debug\app.exe` while the installed app's Settings says "on". The same happens if the install folder changes. **Fix:** in release setup, `if autolaunch.is_enabled()? { autolaunch.enable()?; }` to refresh the path. In dev builds, use a different app name (`"Stucky Notes (dev)"`) or skip autostart. **Verified** from the crate source. I didn't read or touch the registry.

### C-18 (Low): No IME composition guard on Enter/Backspace

[RowEditor.svelte:103](../src/lib/editor/RowEditor.svelte:103)

With a Japanese, Chinese or Korean IME, Enter confirms the composition. The handler splits the row as well, and can split mid-composition. **Fix:** `if (event.isComposing || event.keyCode === 229) return;` at the top of `onkeydown`. **Suspected.**

### C-19 (Low): A text line starting with two spaces turns into an indented row on reload

[rows.ts:24](../src/lib/rows.ts:24)

In a text note, typing `  code()` (two leading spaces) on a top-level row saves `"  code()"`. On reload, `parseRows` reads it as an indent-1 row `code()`, so the spaces become an indent. Pasting indented text does the same. The stored content survives, but the note looks different after a restart. **Fix:** escape it (store top-level leading spaces as `\u00a0`), or accept the behaviour and document it in the content-format ticket. **Verified (probe cases 1–2).**

### C-20 (Low): CRLF and `- [X]` lines aren't parsed; pasting a Markdown checklist doubles the boxes

[rows.ts:15](../src/lib/rows.ts:15), [RowEditor.svelte:139](../src/lib/editor/RowEditor.svelte:139)

`TASK` doesn't match a line ending in `\r` (in JS, `.` doesn't match `\r`), or `[X]`. A backup edited on Windows, or one written by another tool, shows `- [ ] Milk` as literal text inside a new box. It's then saved as `- [ ] - [ ] Milk`. Pasting a copied checklist into a checklist row gives the same doubled markup. **Fix:** `/^( {2})?- \[([ xX])\] ?(.*?)\r?$/`, normalise `\r\n` → `\n` in `parseRows` and in `insertText`, and when pasting into a checklist, parse the markup into rows. **Verified (probe cases 3 and 5).**

### C-21 (Low): Drag-and-drop text bypasses the row model; an image paste deletes the selection

[RowEditor.svelte:139](../src/lib/editor/RowEditor.svelte:139), [RowEditor.svelte:252](../src/lib/editor/RowEditor.svelte:252)

Dropping multi-line text, or anything else the browser inserts natively, puts newlines inside a single row through `bind:textContent`. The row then shows several lines until reload, when it splits. Pasting an image or other non-text over a selection runs `insertText(…, '')` and deletes the selected text. **Fix:** a `beforeinput` handler that routes `insertFromDrop`, `insertParagraph` and `insertLineBreak` through `insertText`, and `if (!text) return;` before applying a paste. **Suspected.**

### C-22 (Low): `csp: null` plus raw SQL in every window: any injected script owns the database and disk

[tauri.conf.json:15](../src-tauri/tauri.conf.json:15), [default.json:6](../src-tauri/capabilities/default.json:6), [notes.json:9](../src-tauri/capabilities/notes.json:9), [chores.json:6](../src-tauri/capabilities/chores.json:6), [welcome.json:9](../src-tauri/capabilities/welcome.json:9)

I found no XSS vector: content is rendered as text, and links are restricted to http/https/www. But there's no CSP, and every window has `sql:allow-execute` and `sql:allow-load`. So a single injection would be arbitrary SQL, including `ATTACH 'C:/…/x.db'`, which creates files anywhere the user can write, and `load` on any database path. **Fix:** set a CSP (`default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'`) and test the inline styles and Svelte's hydration script. Later, move SQL behind typed Rust commands. **Verified** (config only, no exploit).

### C-23 (Low): WebView2's browser keys and context menu are live (F5 reload, Ctrl+P, Back)

[note page:266](../src/routes/note/[id]/+page.svelte:266), [dashboard:258](../src/routes/+page.svelte:258)

wry leaves browser accelerator keys on by default, and Tauri 2.12 doesn't expose the switch. F5 or Ctrl+R reloads a note window and drops any pending debounced text. Ctrl+P opens Print. Ctrl+F opens find in notes. Ctrl+Shift+I may work. A right-click outside a row offers Back, Reload, Save as and Print. **Fix:** in the root layout, `keydown` → `preventDefault()` for F5, Ctrl+R, Ctrl+P, Ctrl+Shift+I and Ctrl+U in release builds, and a `contextmenu` handler that allows it only on editable rows (for spellcheck). **Verified** (wry default).

### C-24 (Low): The Win+D watcher does a store lookup and an unbounded z-order walk 4 times a second, forever

[show_desktop.rs:95](../src-tauri/src/show_desktop.rs:95), [show_desktop.rs:133](../src-tauri/src/show_desktop.rs:133), [show_desktop.rs:192](../src-tauri/src/show_desktop.rs:192), [show_desktop.rs:212](../src-tauri/src/show_desktop.rs:212), [settings.rs:10](../src-tauri/src/settings.rs:10)

Every 250 ms (10 ms in bursts), the watcher runs `SetWindowPos(HWND_BOTTOM)` on the helper. `settings::get` then calls `app.store()`, which goes through `StoreBuilder::build()` and `resolve_store_path` (path resolution plus two locks) on every tick. `icon_host()` runs `FindWindow` calls, and `is_behind` walks `GW_HWNDNEXT` with no cap; MSDN warns such loops can spin when windows are destroyed mid-walk. The cost is small, but it never stops, including while the setting is off and on battery. **Fix:** cache the setting in an `AtomicBool`, updated from `settings:changed` (and skip the work when it's off). Cap the walk at around 4096 steps. Optionally stretch the idle interval to 500 ms, since the foreground hook already triggers the bursts. **Verified.** I checked that ordering against `set_note_layer`/`set_note_raised` is race-free (both run on the main thread; state behind a Mutex).
**Win+D:** any change here **is** a Win+D change. Re-test Win+D, Win+D twice, the taskbar corner and Aero Peek after it.

### C-25 (Low): Notes that never get focus stay at normal memory priority

[notes.rs:93](../src-tauri/src/notes.rs:93), [win32.rs:63](../src-tauri/src/win32.rs:63)

The low-memory lever only flips on `Focused(false)`. A note restored at launch without foreground rights never gets a focus event, so it stays at Normal until you click it and click away. With 20 notes, most of them sit like that. **Fix:** call `set_low_memory(&window, true)` after `show()` when the window isn't focused. **Suspected.**

### C-26 (Low): Release workflow: unpinned actions next to the signing key, no Rust checks in CI

[release.yml:15](../.github/workflows/release.yml:15), [release.yml:19](../.github/workflows/release.yml:19), [release.yml:41](../.github/workflows/release.yml:41), [release.yml:44](../.github/workflows/release.yml:44)

`checkout@v7`, `setup-bun@v2`, `rust-toolchain@stable`, `rust-cache@v2` and `tauri-action@v1` are tag-pinned, and they run in the job that holds `TAURI_SIGNING_PRIVATE_KEY`. A compromised tag could sign malicious updates that every install would accept. `checkout` keeps the token in place (`persist-credentials` defaults to true). CI runs `check` and `test`, but not `cargo test`, `clippy`, `bun run lint` or `cargo fmt --check`. The `Cargo.toml` version is bumped by hand, and `docs/releasing.md` doesn't mention it. **Fix:** pin by SHA, set `persist-credentials: false`, add a Rust check step, and pin the Rust version in `rust-toolchain.toml`. **Verified.**

### C-27 (Low): Restore applies a merge computed before the confirm, one row at a time

[BackupSettings.svelte:75](../src/lib/ui/BackupSettings.svelte:75), [BackupSettings.svelte:98](../src/lib/ui/BackupSettings.svelte:98)

The merge is computed when the file is chosen. If you keep typing in a note while the confirm dialog is open, then confirm, the older backup copy can overwrite the newer edit, because it was "newer" at selection time. Rows are upserted one by one, not in a transaction, so a failure halfway leaves a partial restore. Restored `x`/`y` aren't applied to windows that are already open; they move on next launch. **Fix:** recompute the merge on confirm, run all upserts in one transaction (`BEGIN`/`COMMIT` through `execute`), and send `monitors:changed`-style re-placement to open windows. **Verified (trace).**

### C-28 (Low): Accessibility basics: unnamed textboxes, dialog label, radiogroup keys

[RowEditor.svelte:260](../src/lib/editor/RowEditor.svelte:260), [Dialog.svelte](../src/lib/ui/Dialog.svelte), [Segmented.svelte](../src/lib/ui/Segmented.svelte)

The editable rows are `role="textbox"` with no accessible name; a screen reader announces "edit text" for every row. `Dialog` has no `aria-labelledby`/`aria-describedby`. `Segmented` is a radiogroup without arrow-key movement or a roving tabindex. **Fix:** `aria-label={checklist ? 'Task' : 'Line'}` (or name the list), wire the dialog's title and body ids, and add arrow-key handling to Segmented. **Verified.**

---

## Nits

- **N-01** `noteBlur` is defined, defaulted and parsed in [settings.ts:17](../src/lib/settings.ts:17), but nothing reads it.
- **N-02** `home_monitor` is in the schema, the backup format and the mapping ([notes.ts:87](../src/lib/notes.ts:87)), but nothing ever writes it. The saved `scale` isn't used when rescuing a note across different DPIs either.
- **N-03** `bun run lint` exits 1: prettier flags [chores.json](../src-tauri/capabilities/chores.json) and [default.json](../src-tauri/capabilities/default.json) (single-line arrays). ESLint never runs because of it. It's clean when run on its own.
- **N-04** The Dashboard's `now` ([dashboard:61](../src/routes/+page.svelte:61)) only refreshes on `load()`, so "Today"/"Yesterday" labels go stale overnight if nothing changes.
- **N-05** The migrations list in [lib.rs:20](../src-tauri/src/lib.rs:20) is written out by hand. The tests apply every file in `migrations/`, so a 0002 added to the folder but not the list would pass tests and never run in the app. A small Rust test comparing the two would catch it.
- **N-06** `key in COLUMNS` ([notes.ts:117](../src/lib/notes.ts:117)) also accepts prototype keys (`toString`). It's unreachable with typed callers, but `Object.hasOwn` is the right check.
- **N-07** `tauri.conf.json` sets no `publisher`/`copyright`, so NSIS and Add/Remove Programs show defaults. There's no third-party licence notice, and the bundled OFL font licences aren't linked from anywhere in the app.
- **N-08** The file dialogs from `files.rs` have no parent window, so they can open behind the Dashboard.
- **N-09** `save_backup` writes in place ([files.rs:111](../src-tauri/src/files.rs:111)). A crash mid-write corrupts the file you overwrote (same-day names collide). Write to a temp file and rename.
- **N-10** ArrowUp/Down keep the character offset, not the x position. Shift+Arrow between rows is intercepted, so selection can't extend across rows. ArrowLeft/Right at a row's edge don't move to the next row.
- **N-11** `desktop_notes` in `ShowDesktop` ([show_desktop.rs:24](../src-tauri/src/show_desktop.rs:24)) is never pruned when a note window is destroyed. It's harmless (`get_webview_window` returns None), but it grows over a long session.
- **N-12** The hotkey recorder can't capture the hotkey that's currently registered, because `RegisterHotKey` swallows it and makes a note instead. Unregister while recording.

---

## Checked and fine

- **SQL injection:** column names come from a fixed map, and values are bound.
- **Dev routes:** `src/routes/dev/*` return 404 in release (`if (!dev) error(404)`).
- **Windows shutdown:** tao handles `WM_ENDSESSION` → `RunEvent::Exit`, which closes the sqlx pools. With `synchronous=FULL` and a rollback journal, a kill is crash-safe.
- **Kind-toggle remount order** in Svelte 5 (`{#key revision}` after content and kind are set): correct.
- **`set_note_layer` / `set_note_raised` vs the watcher:** both run on the main thread, state sits behind a Mutex, and changing layer or flipping the setting while raised is handled.
- **Explorer restart:** tray-icon re-adds the icon on `TaskbarCreated`, and `icon_host()` is looked up fresh every tick. Not tested on a device; the memory file lists it as untested.
- **Hotkey:** `MOD_NOREPEAT` is set, so holding the hotkey doesn't flood notes; pressing it twice gives two separate notes, as intended.
- **`BUILDING_MAIN`** prevents a double Dashboard.
- **`files.rs`:** path handling (`safe_name`, `new_folder`) and the 50 MB backup cap.
- **Links:** only http/https/www are detected; the opener uses `ShellExecuteW` with the URL, with no command line built.
- **Updater:** signature check, semver comparison, draft handling. Versions are 1.0.0 everywhere; the tag check works; the v0.1.0 release run succeeded.
- **Deletes:** `deleteForever`/`emptyTrash` only touch rows with `deleted_at` set.
- **Dashboard draft:** re-applied in `load()`, so a refresh during typing keeps the draft.

---

## Tooling results

| Command                                             | Result                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bun run test`                                      | 11 files, 138 tests, all pass                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `bun run check`                                     | 0 errors, 0 warnings (571 files)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `bun run lint`                                      | **Fails**: prettier flags `src-tauri/capabilities/chores.json` and `default.json` (N-03). `bunx eslint .` alone: clean. `bunx prettier --check src`: clean                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `cargo test` (separate target dir)                  | 5 passed, 0 failed                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `cargo clippy --all-targets -- -W clippy::pedantic` | Exit 0. 36 pedantic warnings plus 1 in build.rs (missing semicolon). None affect correctness: 14 `needless_pass_by_value` (Tauri command args), 11 `doc_markdown`, 3 `borrow_as_ptr` ([show_desktop.rs:202](../src-tauri/src/show_desktop.rs:202)–204), 2 single-arm match on unit (notes.rs), 2 `cast_possible_wrap` ([win32.rs:18](../src-tauri/src/win32.rs:18)), 1 `cast_possible_truncation` ([win32.rs:53](../src-tauri/src/win32.rs:53)), 1 needless `continue` ([files.rs:42](../src-tauri/src/files.rs:42)), 1 `map_unwrap_or` ([show_desktop.rs:43](../src-tauri/src/show_desktop.rs:43)), 1 `missing_panics_doc` ([lib.rs:30](../src-tauri/src/lib.rs:30)). Default clippy: clean |

Scratch probe (outside the repo): `C:\Users\jamal\AppData\Local\Temp\claude\1939a52c000c617d\e7b32933-0900-439b-8e55-8237aa5b4fac\scratchpad\rows-probe.ts`. It covers cases 1–7: leading spaces, pasted indent, CRLF/`[X]`, the kind round trip, a Markdown paste, merge vs geometry, and backup id validation.

## Tests: what's covered and the gaps that matter

**Covered well (pure logic):** `rows.ts` (split, merge, indent, cut, convert), the `notes.ts` SQL against real migrations through `node:sqlite`, backup parse and merge, placement and rescue, hotkey parsing and display, settings parsing, link detection, debounce, Dashboard helpers, and the welcome placement. Rust: hotkey parsing, theme mapping, `ShowDesktop` layer state, `safe_name`, `new_folder`.

**Gaps that matter, in order:**

1. **RowEditor in a DOM** (vitest-browser or jsdom with Testing Library): Enter, Backspace, Delete, Tab, Ctrl+X, paste, drop, IME and undo. C-06, C-10, C-18, C-20 and C-21 would all have shown up here.
2. **Note page lifecycle:** focus state after `setUp`, the `!focused` reload guard, the hand-over between Dashboard and window (C-02, C-03, C-04). Mock `@tauri-apps/api` and drive the events in the order Windows sends them.
3. **Kind round trip:** a test asserting what `convertContent` loses (C-05) would make the decision explicit.
4. **Restore merge vs geometry-bumped `updated_at`** (C-07), and id validation (C-12).
5. **Chore loop resilience:** one rejected open mustn't stop the others (C-12).
6. **Capability coverage:** a test that every Tauri API each window calls is allowed by that window's capability files (C-09).
7. **Migrations parity:** the list in `lib.rs` matches the `migrations/` folder (N-05).
8. **Watcher detection:** `is_behind`/`icon_host` behind a trait, so the "raised" decision can be tested with a fake z-order. Today only the state struct is tested, and the detection logic is the part a Windows update would break.
9. **Updater offer/install** (C-01, C-16) and the `set_hotkey` fallback: currently untested.
