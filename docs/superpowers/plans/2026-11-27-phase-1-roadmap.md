# Phase 1 Roadmap

The order we build Stucky Notes Phase 1 in. Each chunk ends with something you can run and review. It gets its own detailed plan (`docs/superpowers/plans/<date>-chunk-<n>-<name>.md`) when we reach it, so each plan can use what the chunks before it taught us.

**Spec:** the decisions in [docs/wayfinder/map.md](../../wayfinder/map.md) (each line links to its ticket) and [DESIGN.md](../../../DESIGN.md).

## How we work

- One chunk at a time, on its own branch, merged into `main` once you've reviewed it.
- Every step explains the Tauri concept behind it. The code stays plain; comments only where something is Tauri-specific.
- Pure logic (parsing, placement, sync rules) gets unit tests with Vitest. Window behaviour gets a manual checklist run in `bun tauri dev`.

## Chunks

| #   | Chunk               | Done when                                                                                                                                                                                                                         | Tauri concept                                                      |
| --- | ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| 0   | Tauri scaffold      | **Done.** `bun tauri dev` opens a window                                                                                                                                                                                          | Project layout, `tauri.conf.json`                                  |
| 1   | Design foundations  | **Done.** DESIGN.md's tokens, fonts, icons and theme switching work in a dev-only `/dev/design` page, in both themes                                                                                                              | None; frontend only                                                |
| 2   | Storage             | **Done.** Notes live in SQLite with migrations; a small `notes` module (create, update, list, trash, restore) has tests                                                                                                           | Plugins, capabilities and permissions                              |
| 3   | Note window         | **Done.** A note opens from Rust as a frameless window; drag, resize, position saved, the two layer modes, hidden from Alt+Tab, low memory when unfocused (and the lag check)                                                     | Commands, the window builder, window events, Win32 calls from Rust |
| 4   | Note editor         | **Done.** Text and checklist notes with sub-tasks, kind toggle, colours, clickable links; edits save at once and reach other windows; Ctrl+X cuts a line; slim scrollbar                                                          | Events between windows, the opener plugin                          |
| 5   | App lifecycle       | **Done.** Tray icon and menu, app survives zero windows, Ctrl+Alt+N opens a note at the cursor, notes reopen on launch, monitor rescue and return home                                                                            | Tray, global shortcuts, `prevent_exit`, monitors                   |
| 6   | Releases            | **Done.** A GitHub Action tests, builds, signs and drafts each release (v1.0.0 was the first published); installed builds check every 6 hours and restart into an update. Proven end to end once 1.0.1 updates an installed 1.0.0 | The updater plugin, update signing, CI builds                      |
| 7   | Dashboard           | **Done.** Note list with search and filter, show/hide, editor side pane, Trash; native frame with a tinted title bar (Mica tried and dropped)                                                                                     | Native window effects, window theme                                |
| 8   | Settings and backup | **Done.** Settings view: theme, note text size, note opacity, hotkey, new-note colour and layer, start with Windows; Markdown export, JSON backup and restore (blur filed)                                                        | Store, autostart and dialog plugins                                |
| 9   | First run           | **Done.** A welcome window with the hotkey and a start-with-Windows switch (off) on first launch, and a sample checklist note beside it                                                                                           | Detecting first launch                                             |
| 10  | 1.0                 | **Done.** Polish, Win+D (shipped behind a setting that starts on), the pre-launch audit's 30-item ship list, then v1.0.0 released on 2026-11-29                                                                                   | Release builds, the updater end to end                             |

**Why this order:**

- Storage (2) comes before windows (3) because a window needs somewhere to save its position.
- The editor (4) needs both.
- Releases (6) come straight after a usable notes app (5), because the "Who the first release is for" ticket wants the updater early: friends can install from chunk 6, and the Dashboard, Settings and first run then reach them as updates.

## Decided in tickets, built in chunks

| Decision (ticket)                                     | Chunk                         |
| ----------------------------------------------------- | ----------------------------- |
| Window layer modes per note                           | 3                             |
| Hide notes from Alt+Tab?                              | 3                             |
| Commit to one webview per note?                       | 3                             |
| Frameless, transparent, layered note windows          | 3                             |
| How note content is written and stored                | 2 (storage), 4 (editor)       |
| Editing a note from the Dashboard                     | 4 (sync), 7 (pane)            |
| Closing, hiding, collapsing and deleting a note       | 3, 4, 7                       |
| Where a new note appears, and the default hotkey      | 5                             |
| Monitors and DPI / behaviour details (monitor return) | 2 (columns), 5 (logic)        |
| Behaviour details (tray, size, theme)                 | 1 (theme), 3 (size), 5 (tray) |
| Note transparency and translucency                    | 8                             |
| What the Dashboard and Settings windows hold          | 7, 8                          |
| Export and import formats                             | 8                             |
| Where app updates are published                       | 6                             |
| What happens on first launch                          | 9                             |

## The road to 1.0 (decided 2026-11-29)

- **Phase 1 ships as v1.0.0.** The author is the only user for now, so there are no friends' builds to keep working before then.
- **Licence:** GPL-3.0 (`GPL-3.0-only`), in LICENSE, `package.json`, `Cargo.toml` and the bundle.
- **Chunk 10, in order:**
  1. Polish: `Cargo.toml` still says "A Tauri App", authors `["you"]` and crate name `app`; opening the Dashboard twice quickly logs "main window already exists".
  2. The Win+D spike, last before release. Surviving Win+D matters most to the author, so it's tried before 1.0 instead of after it. Rainmeter-style, never WorkerW reparenting. See [Should desktop notes survive Win+D?](../../wayfinder/tickets/desktop-notes-survive-win-d.md) and docs/research/show-desktop.md. If it can't be done cleanly, 1.0 ships without it and the ticket says why.
  3. Release: bump to 1.0.0, tag and push (with the author's go-ahead). The author publishes the draft release and installs it. Then 1.0.1 tests the updater from an installed build.
  4. Chunk 6's docs once the update works: roadmap row 6, the updater-hosting and window-layers tickets, and DESIGN.md's layer line.
- The old `v0.1.0` tag is still on GitHub. Its draft release was deleted.

## Phase 1 is done (2026-11-30)

Phase 1 ends with 1.1, not 1.0:

- **1.0.0** on 2026-11-29, after the pre-launch audit.
- **1.0.1** on 2026-11-29. The installed 1.0.0 updated itself to it, which proved chunk 6 end to end.
- **1.1.0** on 2026-11-30, from the [1.1 roadmap](2026-11-29-1.1-roadmap.md): undo across lines, hide completed, sorting and filtering the list, note shortcuts, robustness and contrast. The installed 1.0.1 updated itself to it.

**Next is Phase 2:** [its roadmap](2026-12-01-phase-2-roadmap.md) (three releases: 1.2 is groundwork and note features, 1.3 macOS and Linux, 1.4 editing across rows). Sign-in and sync are Phase 3, in [Ideas](../../ideas.md).

### At 1.0 (2026-11-29)

- **v1.0.0 is released.** Before it, the pre-launch audit in [audit/](../../../audit/README.md) was worked through: all 30 items in its 1.0 ship list, plus the author's notes from trying the result. Two of its decisions changed the plan: Tailwind's spacing unit is 4px, so the app renders at DESIGN.md's sizes, and the default hotkey stays Ctrl+Alt+N for now.
- **Done in 1.0.1:** install 1.0.0, turn Start with Windows off and on in it (the startup entry still points at an old dev build), then cut 1.0.1 and check that 1.0.0 finds it, shows "update ready" and restarts into it. That proves chunk 6 end to end.
- **What 1.0.1 should carry:**
  - **C-11 (done on `release-1.0.1`):** at first run, if Ctrl+Alt+N types a character with AltGr on any installed layout, the default becomes Ctrl+Alt+Shift+N, or Alt+Shift+N if that types one too, and it's saved. Settings warns when the chosen keys type a character.
  - **C-03, the Rust half (done on `release-1.0.1`):** the audit's `.focused(false)` doesn't work on tao 0.37, which drops the flag once the window exists, and `WS_EX_NOACTIVATE` doesn't stop `SW_SHOW` either (both tested). Instead, `set_note_layer` hands the front back to our own window that had it (the Dashboard) after a note's first show, unless the note asked for focus (`?new`, `?focus`). Run the Win+D checklist before tagging.
  - The website, stucky.wurks.studio, in Settings → About, the README, the installer's homepage and the repo.
  - **Win+D (found after 1.0):** the note you'd used sank on the Win+D after undoing one. Fixed in `show_desktop.rs`; see docs/research/show-desktop.md.
  - A "?" in the Dashboard sidebar opens the shortcuts dialog (asked for by a tester who had moved the welcome note to the Trash).
- **After that,** the audit's own order: 1.0.x is undo across lines (Q-11), an `edited_at` column so dragging a note doesn't reorder the list (C-07, D-16), C-12 and C-23, and the "Soon after 1.0" lists in [audit/01](../../../audit/01-design-and-ux.md#soon-after-10) and [audit/03](../../../audit/03-qol-polish-and-roadmap.md#soon-after-10-10x--11). Sync and other platforms are Phase 2, in [Ideas](../../ideas.md).

## Open before the chunks that need them

- **Dashboard width with the editor pane** (decided in chunk 7): the window opens at 1040 × 640, and the sidebar folds to a 56px icon rail, by hand or by itself while the pane is open below 1040px.
- **Mica** (decided in chunk 7): dropped. It was barely visible and a translucent Dashboard added nothing. The title bar is tinted to the canvas instead.
- **Frosted blur on notes** (decided in chunk 8): filed for later. Two spikes: acrylic filled the whole square window, and once Windows rounded it (window exactly the paper) it still left a faint border and turned solid whenever the note lost focus. See [Note transparency and translucency](../../wayfinder/tickets/note-transparency.md) and docs/research/rounded-acrylic.md.
