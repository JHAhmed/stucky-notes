# Phase 1 Roadmap

The order we build Stucky Notes Phase 1 in. Each chunk ends with something you can run and review. It gets its own detailed plan (`docs/superpowers/plans/<date>-chunk-<n>-<name>.md`) when we reach it, so each plan can use what the chunks before it taught us.

**Spec:** the decisions in [docs/wayfinder/map.md](../../wayfinder/map.md) (each line links to its ticket) and [DESIGN.md](../../../DESIGN.md).

## How we work

- One chunk at a time, on its own branch, merged into `main` once you've reviewed it.
- Every step explains the Tauri concept behind it. The code stays plain; comments only where something is Tauri-specific.
- Pure logic (parsing, placement, sync rules) gets unit tests with Vitest. Window behaviour gets a manual checklist run in `bun tauri dev`.

## Chunks

| #   | Chunk               | Done when                                                                                                                                                                     | Tauri concept                                                      |
| --- | ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| 0   | Tauri scaffold      | **Done.** `bun tauri dev` opens a window                                                                                                                                      | Project layout, `tauri.conf.json`                                  |
| 1   | Design foundations  | **Done.** DESIGN.md's tokens, fonts, icons and theme switching work in a dev-only `/dev/design` page, in both themes                                                          | None; frontend only                                                |
| 2   | Storage             | **Done.** Notes live in SQLite with migrations; a small `notes` module (create, update, list, trash, restore) has tests                                                       | Plugins, capabilities and permissions                              |
| 3   | Note window         | **Done.** A note opens from Rust as a frameless window; drag, resize, position saved, the two layer modes, hidden from Alt+Tab, low memory when unfocused (and the lag check) | Commands, the window builder, window events, Win32 calls from Rust |
| 4   | Note editor         | **Done.** Text and checklist notes with sub-tasks, kind toggle, colours, clickable links; edits save at once and reach other windows; Ctrl+X cuts a line; slim scrollbar      | Events between windows, the opener plugin                          |
| 5   | App lifecycle       | **Done.** Tray icon and menu, app survives zero windows, Ctrl+Alt+N opens a note at the cursor, notes reopen on launch, monitor rescue and return home                        | Tray, global shortcuts, `prevent_exit`, monitors                   |
| 6   | Releases            | A GitHub Action builds and publishes a release; installed builds update themselves                                                                                            | The updater plugin, update signing, CI builds                      |
| 7   | Dashboard           | **Done.** Note list with search and filter, show/hide, editor side pane, Trash; native frame with a tinted title bar (Mica tried and dropped)                                 | Native window effects, window theme                                |
| 8   | Settings and backup | **Done.** Settings view: theme, note text size, note opacity, hotkey, new-note colour and layer, start with Windows; Markdown export, JSON backup and restore (blur filed)    | Store, autostart and dialog plugins                                |
| 9   | First run           | Welcome window, start-on-boot opt-in, sample note                                                                                                                             | Detecting first launch                                             |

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

## Open before the chunks that need them

- **Dashboard width with the editor pane** (decided in chunk 7): the window opens at 1040 × 640, and the sidebar folds to a 56px icon rail, by hand or by itself while the pane is open below 1040px.
- **Mica** (decided in chunk 7): dropped. It was barely visible and a translucent Dashboard added nothing. The title bar is tinted to the canvas instead.
- **Frosted blur on notes** (decided in chunk 8): filed for later. Two spikes: acrylic filled the whole square window, and once Windows rounded it (window exactly the paper) it still left a faint border and turned solid whenever the note lost focus. See [Note transparency and translucency](../../wayfinder/tickets/note-transparency.md) and docs/research/rounded-acrylic.md.
