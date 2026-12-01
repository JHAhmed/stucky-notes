# 2A chunk 3: windows and lifecycle, implementation plan

> Built step by step in-session, one task at a time. Each fix gets a test that fails first, where the code can be tested.

**Goal:** The note page gets lifecycle tests in Chromium. With them, the window bugs in this chunk get fixed: a race when one note opens twice, a hidden webview left behind by a failed setup, a blind 500 ms wait on Quit, a stale autostart path, the memory priority of notes that never get focus, file dialogs with no parent, a list that never forgets closed notes, a hotkey recorder that can't record the current hotkey, and notes saved at a minimised window's size.

**Spec:** [the Phase 2 roadmap](2026-12-01-phase-2-roadmap.md), 2A chunk 3. Backlog rows T-03, T-06, C-13, C-14, C-15, C-17, C-25, C-29, N-08, N-11 and N-12.

**⚠ A note-window chunk.** Run the Win+D checklist after it: steps 1 and 5–8 of [audit 03's list](../../../audit/03-qol-polish-and-roadmap.md#wind-regression-checklist), and the Win+D-twice sequence (use a note, Win+D, Win+D again, switch app, Win+D), with `scripts/win-d-probe.ps1` running. The owner does the restore step; the computer-use tool can't press Win+D while the desktop has focus.

**Not in this chunk:**

- The Win+D watcher's own work (C-24, T-05) is chunk 4.
- Upgrading Tauri for the tao fix (tao#1419). No tao release has it yet: 0.38.0 came out the day before it merged, and Tauri 2.12.7 is on tao 0.37. C-29's guards don't depend on it. Check again when Tauri next moves tao.

## Where things stand (checked 2026-12-01)

- **The note page** (`src/routes/note/[id]/+page.svelte`) runs `setUp()` on mount: it reads the note, creates it for `?new`, places the window (`targetRect` → `moveTo`), shows it through `set_note_layer`, then adds its listeners. It has no tests. RowEditor's tests (chunk 2) show the pattern: Vitest's `browser` project, `vi.mock` for Tauri modules.
- **C-13:** `open_note` (`src-tauri/src/notes.rs`) looks for the window, and builds it if there's none. It's async, so two quick calls can both find nothing; the second build fails with "a webview with label … already exists", and the Dashboard's list goes stale.
- **C-14:** `setUp()` has no `catch`. If it throws (the database is locked, say), the window stays a hidden webview: no note on screen, memory still used, and nothing in the log.
- **C-15:** `notes::save_all` emits `app:before-exit` and sleeps 500 ms. Tray Quit and the updater's Restart both call it. The note page and the Dashboard flush their debounced saves on that event, but nobody says when the write is done. `debounce` in `src/lib/note-window.ts` returns nothing from `flush()`, so the write's promise is dropped.
- **C-17:** the autostart plugin registers the exe's path once, when you turn it on. After the folder changes (a reinstall elsewhere, or the dev exe), Windows' Startup list still says "on" but points at the old path. Dev and installed builds share the entry name "Stucky Notes", so a dev run can repoint the real one.
- **C-25:** `build_note_window` sets low memory on `WindowEvent::Focused(false)`. A note shown without focus (at launch, or from the Dashboard's show button) never gets that event, so it stays at normal priority.
- **C-29:** Windows gives a minimised window a 160×28 frame at (-32000, -32000). `saveRect` saves whatever `innerSize()` reports. On restore, `placeNote` rescues the off-screen position but keeps the size, and `setSize` doesn't enforce `min_inner_size`. Three dev notes are stuck at 160×28: a card 144×12 px. The tao bug in [docs/research/show-desktop.md](../../research/show-desktop.md) (tao#1318) leaves exactly this ghost, and tao 0.37.3 has no fix (its `WM_SIZE` handler never syncs `MINIMIZED`). Notes can't be minimised today (`minimizable(false)`), so these are likely from before 1.0's chunk 10. That isn't proven, so the guard goes in anyway, with a log line that says when it happens.
- **N-08:** `files.rs` opens its save and pick dialogs with no parent. They can open behind the Dashboard.
- **N-11:** `ShowDesktop` keeps a `desktop_notes` set of labels. Destroying a window doesn't remove its label, so the watcher keeps looking for windows that are gone. Harmless today, but the list only grows.
- **N-12:** while the recorder in `HotkeyInput.svelte` is listening, pressing the current hotkey makes a new note: it's a registered global hotkey, so Windows takes the keypress first and the page never sees it.
- **T-06:** `updates::check` mixes the status decision with the network call, and `hotkey::first_hotkey` mixes the fallback choice with saving. Neither decision has a test.

## Decisions

Settled by the roadmap and backlog, so nothing to ask:

- Quit and Restart wait for every window to say it saved, **up to 2 s**, then go anyway.
- Autostart refreshes its path at launch when it's on. Dev builds register as **"Stucky Notes (dev)"**, so they never touch the installed app's entry.

Mine, small enough to state rather than ask:

- **C-29's repair** gives a note that's smaller than the minimum the **new-note size** (260×260 plus margins, at the screen's scale), not the minimum. It then looks like a fresh note in the same spot, instead of a cramped one.
- **C-13** is fixed in Rust with a set of labels being built. A second `open_note` for a label in that set returns `Ok` at once: the first call is already building that window and will show it. It doesn't fail. (The plan first said the second call would wait for the first. Returning gives the same result without holding a task open, so the build went that way.)
- **T-03** mounts the real note page in Chromium, with `@tauri-apps/api/window`, `@tauri-apps/api/core`, `@tauri-apps/api/event`, `#lib/db.ts`, `#lib/notes.ts`, `#lib/settings.ts` and `#lib/sync.ts` mocked. The tests check calls (where the window moved, what it saved, whether it showed or was destroyed), not pixels.

## Architecture

- `src/lib/placement.ts` gains `usableSize(rect, scale)`, which returns the rect with the new-note size when either side is under the minimum (`200 + 2·8` by `160 + 2·8` logical px, times the scale). The note page's `targetRect` applies it before `placeNote`, so every restore repairs a bad size. Pure, with unit tests.
- `src/lib/note-window.ts`: `debounce`'s `fn` may return a promise, and `flush()` returns it (or a resolved promise when nothing is pending). The note page's `saveGeometry` passes `saveRect` straight through instead of `() => void saveRect()`.
- Note page:
  - `saveRect` returns early when `appWindow.isMinimized()`.
  - `onMount` runs `setUp().catch(failed)`. `failed` sends the error to `report_error` and calls `appWindow.destroy()`.
  - On `app:before-exit` with a request id, it awaits both flushes and then invokes `exit_saved` with the id. The Dashboard does the same.
- `src-tauri/src/notes.rs`:
  - `Opening` (a `Mutex<HashSet<String>>` in managed state) guards `open_note` and `new_note`.
  - `save_all` sends `app:before-exit` with a request id to the open windows and waits until every one has called `exit_saved`, or 2 s have passed. It uses a `Mutex` plus `Condvar` in a small `ExitSaves` struct that can be tested on its own.
  - `build_note_window` sets low memory right after building, unless the note opens focused.
  - On `WindowEvent::Resized`, it logs once if the window is minimised (`window.is_minimized()`), so a C-29 case says when it happened.
  - On `WindowEvent::Destroyed`, it calls `ShowDesktop::forget(label)`.
- `src-tauri/src/files.rs`: each command takes the calling `WebviewWindow`, and its dialog gets `.set_parent(&window)`.
- `src-tauri/src/lib.rs`: the autostart builder takes `.app_name("Stucky Notes (dev)")` under `cfg!(debug_assertions)`. In `setup`, if `app.autolaunch().is_enabled()`, it calls `enable()` again, which rewrites the path.
- `src-tauri/src/hotkey.rs`: new `pause_hotkey` and `resume_hotkey` commands unregister the global hotkey and register it again. `HotkeyInput` calls them in `start()` and `stop()`, on destroy, and when the window loses focus mid-recording. The app's own commands need no capability entries.
  - `pick_hotkey(types: impl Fn(&str) -> Option<String>) -> &'static str` is split out of `first_hotkey`.
- `src-tauri/src/updates.rs`: `status_after(result: Result<Option<String>, ()>, waiting: bool, asked: bool) -> Option<Status>` is split out of `check`.

## Tasks

- [x] **Note page harness (T-03).** `src/routes/note/[id]/page.svelte.test.ts` mounts the page with the mocks above. First tests, for today's behaviour, all passing: a saved note moves to its saved rect and is shown through `set_note_layer`; `?focus` focuses the window; a note that's hidden or in the Trash destroys its window.
- [x] **C-29: a minimised size is never saved, and a bad one is repaired.** Failing tests first:
  - `usableSize` unit tests: 160×28 becomes the new-note size, and 216×176 and above stay as they are, at scales 1 and 1.5.
  - A test that a ghost at (-32000, -32000) with 160×28, through `usableSize` then `placeNote`, comes back on a screen at the new-note size.
  - Page tests: a resize while minimised saves nothing, and a note saved at 160×28 opens at the new-note size and saves it.
  - Then the fix and the Rust log line. In the dev build the three stuck notes open at full size.
- [x] **C-14: a failed setup is logged and destroyed.** Failing page test: `getNote` throws, and the page reports the error and destroys the window. Then the `try`/`catch`.
- [x] **C-15: Quit waits for the saves.**
  - `debounce` tests: `flush()` returns the write's promise.
  - Rust tests for `ExitSaves`: it returns as soon as every label has answered, and after 2 s when one never answers.
  - A page test: `app:before-exit` leads to `exit_saved` only after `updateNote` has resolved.
  - Then the wiring in Rust, in the note page and in the Dashboard. `exit_saved` is the app's own command, so it needs no capability entry; the capability test gained `isMinimized`.
- [x] **C-13: opening one note twice.**
  - Rust tests for `Opening`: a label can't be claimed twice, and releasing it lets it be claimed again.
  - Then `open_note` and `new_note` use it.
  - In the dev build, double-click a note's Open in the Dashboard quickly: one window, and no error in the log.
- [x] **C-25 and N-11: memory priority and the watcher's list.** A Rust test that `ShowDesktop::forget` removes a label. Then low memory at build, and `forget` on `Destroyed`. In the dev build, a note shown from the Dashboard without focus is at low priority: check with the WebView2 process in Task Manager's Details tab, or log the level once.
- [x] **N-08: file dialogs belong to the Dashboard.** `.set_parent` on all three dialogs. In the dev build: Settings → Backup, Export, and Restore each open in front of the Dashboard.
- [x] **C-17: autostart.** Dev name and the refresh at launch. In the dev build, turn Start with Windows on, and check `HKCU\Software\Microsoft\Windows\CurrentVersion\Run` from outside the Claude package: there's a "Stucky Notes (dev)" value, and the installed app's own entry is untouched. Turn it off again afterwards.
- [x] **N-12: recording the current hotkey.** `pause_hotkey` and `resume_hotkey`, called by `HotkeyInput`. In the dev build, record Ctrl+Alt+N while it's the hotkey: the recorder shows it and no note opens. Escape brings the hotkey back.
- [x] **T-06: updater and hotkey fallback tests.**
  - `status_after`: a found version gives Ready; nothing new gives UpToDate, or no change while one waits; a failure gives Failed when asked, Unknown when not, and no change while one waits.
  - `pick_hotkey`: the default when it types nothing, the first fallback that types nothing, and the default when all of them type.
- [ ] **Checks and Win+D.**
  - `bun run check`, lint, `bun run test`, `cargo fmt --check`, `cargo clippy -D warnings`, `cargo test`, and svelte-autofixer on the note page and `HotkeyInput.svelte`.
  - In the dev build: open, hide and show notes from the Dashboard; Quit from the tray with a note mid-edit, then check the edit is there after a restart.
  - The Win+D checklist above, with the owner.
  - Then push, CI green, merge into `1.2` locally, push `1.2`.

## Results (2026-12-01)

- **Checks:** `bun run check`, lint, `bun run test` (unit and Chromium), `cargo fmt --check`, `cargo clippy -D warnings` and `cargo test` pass. svelte-autofixer finds no issues in the note page, the Dashboard or `HotkeyInput.svelte`; its suggestions (`bind:this`, the Dashboard's hotkey `$effect`) are about code from before this chunk.
- **C-29:** the three stuck dev notes ("Checklists", "Notes", "And more, in different colors!") open at 276×276, where they were saved. No "was minimised" line in the log.
- **C-13:** double-clicking a hidden note's row in the Dashboard opens one window, with nothing in the log.
- **N-08:** Export, Back up and Restore each open their dialog in front of the Dashboard.
- **C-17:** turning Start with Windows on in the dev build adds a "Stucky Notes (dev)" value under `HKCU\…\Run`, and turning it off removes it. The "Stucky Notes" value is untouched, though it already points at the debug exe: a dev run from before this fix repointed it. The installed app's refresh at launch (1.2 onwards) rewrites it to the installed path.
- **N-12:** while the recorder listens, Ctrl+Alt+N is free (a test `RegisterHotKey` succeeds), the recorder shows it, and no note opens. Cancelling registers it again.
- **Not checked in the app:** C-25's memory level (covered by code review only), and Quit from the tray mid-edit (handed to the owner with Win+D).
