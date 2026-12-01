# Phase 2 Roadmap

The order Phase 2 is built in, and the releases it ships as. Agreed 2026-12-01. Each chunk gets its own detailed plan when we reach it (`docs/superpowers/plans/<date>-2a-chunk-<n>-<name>.md`), as in Phase 1 and 1.1.

**Spec:** the Phase 2 rows of [the backlog](../../backlog.md). Each chunk below names its rows by ID, and every Phase 2 row appears exactly once. Sign-in, sync and a web editor are Phase 3 ([ideas.md](../../ideas.md)).

## Theme

1.x made Stucky Notes solid on Windows. Phase 2 makes it richer there, then takes it to **macOS and Linux**, on a codebase that's tested and tidy first.

## Stages and releases

Phase 2 is built in five stages, lettered so they don't read as version numbers. They ship as **three releases**:

| Release | Stages                                   | What people get                                                                                                                    |
| ------- | ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| **1.2** | **2A** Groundwork + **2B** Note features | On Windows: note titles, reminders, drag to reorder, collapse, arrange and snap, scheduled backups, text-size keys, and the polish |
| **1.3** | **2C** macOS + **2D** Linux              | Stucky Notes on Mac and Linux                                                                                                      |
| **1.4** | **2E** Editing and safety                | Editing across rows, and the database behind Rust                                                                                  |

**Why this grouping:**

- **2A ships with 2B.** Groundwork alone has nothing to show, and the cap is three releases. Together they make 1.2 a real release.
- **Both ports in one release.** The CI builds, packaging, the updater's `latest.json` and the install docs for new platforms are done once, and the release has one story.
- **2E on its own.** It's the riskiest change in Phase 2, so nothing else is tangled up with it.
- **Note features come before macOS.** Most of them are web code. The ones that move windows (collapse, arrange, reminders) are checked on the Mac during 2C anyway.

## Versions

- Three releases: **1.2, 1.3, 1.4**. There is no 2.0 for a platform.
- **1.x.y** patch releases for fixes, outside the cap. A Win+D break after a Windows update doesn't wait for the next release.
- One migration per release at most, as in 1.1. 1.2 carries migration `0003`; 1.3 and 1.4 aren't expected to need one.

## How we work

Same as 1.1:

- Each release has its own branch (`1.2`, then `1.3` and `1.4`), cut from `main`. One chunk per branch, cut from the release branch and merged back into it locally once its CI run is green. Chunks are named by stage: "2A chunk 3".
- Pull requests are only for releases: one per release takes its branch into `main`, where the tag goes. `main` always matches the latest release, so a 1.x.y fix branches from `main` (decided 2026-12-01).
- Pure logic gets Vitest tests. From 2A chunk 2 on, the editor and the note page get DOM tests too.
- Window behaviour gets a manual run in `bun tauri dev`.
- ⚠ marks chunks that touch note windows, layers, focus or window size. Run the Win+D checklist after them (steps 1 and 5–8 of [audit 03's list](../../../audit/03-qol-polish-and-roadmap.md#wind-regression-checklist), and the Win+D-twice sequence).

### Working with a borrowed Mac

The Mac is a friend's Mac mini (M4, Apple Silicon), borrowed for a few hours at a time. So Mac time is for **running and checking**, never for waiting on builds or reading docs:

- **CI builds the Mac app.** From 2A chunk 1 on, every push compiles on GitHub's macOS runner, so Mac-only code (`#[cfg(target_os = "macos")]`) is at least compiled between sessions. From 2C chunk 1 on, it builds a `.dmg` to download at the start of a session.
- **Each Mac session has a written checklist**, made before it, and its results go into the chunk's plan the same day.
- **Use a separate macOS user account** on your friend's Mac. The app, its data and its Open Anyway approval then stay out of their account, and deleting the account afterwards removes all of it.
- If your friend agrees, macOS Screen Sharing can make short checks possible without borrowing the Mac. Not needed for the plan.
- Only Apple Silicon is tested. The app is a universal build, so it should run on Intel Macs; the release notes say so rather than promising it.
- **Mac sessions don't wait for 2C.** 2C chunk 1 (the `.dmg` in CI) can be pulled forward, so a first look on the Mac can happen during 2A or 2B, whenever the Mac is free.
- 1.3 and 1.4 each need a Mac session before their tag.

## 1.2

### 2A: Groundwork

Everything here runs on Windows. Nothing new to see, apart from the design fixes.

| #   | Chunk                         | Done when                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Rows                                                             | Effort |
| --- | ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- | ------ |
| 1   | CI and checks                 | Every push runs `check`, `test`, lint, `cargo test`, `clippy` and `cargo fmt --check`. Actions are pinned by SHA, `checkout` drops its token, the Rust version is pinned. A test compares the migrations folder with the list in `lib.rs`, and one checks each window's capabilities cover the APIs it calls. A compile-only macOS job runs too (the start of P-14). The bundle names a publisher and copyright, and the app links its licences.                                                                                                                     | C-26, N-05, T-04, N-07                                           | M      |
| 2   | Editor tests and fixes        | RowEditor has DOM tests for Enter, Backspace, Delete, Tab, paste and undo. With them: CRLF and `- [X]` parse, a pasted Markdown checklist becomes rows, two leading spaces survive a reload (or are documented), an image paste leaves the selection alone, and rows have accessible names.                                                                                                                                                                                                                                                                          | T-02, C-19, C-20, C-21, C-28                                     | M      |
| 3   | ⚠ Windows and lifecycle       | The note page has lifecycle tests. Two quick opens of one note don't race; a note whose setup fails is destroyed and logged; Quit waits for every window to say it saved (up to 2 s); autostart's path is refreshed and dev builds use their own entry; notes shown unfocused drop to low memory; file dialogs have the Dashboard as parent; closed notes leave the watcher's list; the hotkey recorder can record the current hotkey; a minimised window's size is never saved, and notes saved that way get a usable size back. Updater and hotkey-fallback tests. | T-03, T-06, C-13, C-14, C-15, C-17, C-25, C-29, N-08, N-11, N-12 | M–L    |
| 4   | ⚠ The Win+D watcher           | The setting is cached instead of read from the store every tick, the z-order walk is capped, and the work stops while the setting is off. The "is the desktop raised" decision is tested against a fake z-order.                                                                                                                                                                                                                                                                                                                                                     | C-24, T-05                                                       | M      |
| 5   | ⚠ Data and security           | Restore recomputes the merge on confirm, writes all or nothing, and moves open notes to their restored places. A Content Security Policy in every window (the first half of P-15). `noteBlur` is gone; `COLUMNS` uses `Object.hasOwn`.                                                                                                                                                                                                                                                                                                                               | C-27, N-01, N-06, P-15 (CSP)                                     | S–M    |
| 6   | Dashboard and Settings polish | Times follow the system locale with relative times, labels and a tooltip, and refresh while open; the Settings layer row reads plainly; segmented controls take arrow keys; hovered and selected rows differ; focus lands somewhere sensible after actions, and Escape in search only clears it; backup messages are plain; the slider is easy to hit; the Trash pane says how to edit; the search field has its own clear button.                                                                                                                                   | D-27, D-32, D-33, D-35, D-39, D-40, D-41, D-42, D-46             | M      |
| 7   | ⚠ Notes, tray and contrast    | Header labels and the pin's tooltip say what they do; the tray says "Open Dashboard" and "Quit Stucky Notes"; focus rings aren't clipped; the switch respects reduced motion; Contrast themes keep state and edges; a resize grip in the paper's corner; the build and DESIGN.md agree, and the dev design page shows every component.                                                                                                                                                                                                                               | D-34, D-43, D-47, D-48, D-20, D-30, D-49, D-50, D-45             | M      |

**Why this order:** CI first, so every later chunk is checked on push. Tests come before or with the fixes they cover. Chunks 3 and 4 are the risky Rust ones, so they come while the list is fresh. The design fixes are last in 2A because they're the easiest to review in the running app.

### 2B: Note features

| #   | Chunk                      | Done when                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Rows                   | Effort |
| --- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------- | ------ |
| 1   | Migration `0003`           | One migration adds a title, a wake time and a list position. Backups carry all three, and older backups still restore. Settled before the chunks that use them, as `0002` was in 1.1.                                                                                                                                                                                                                                                                                                                                                                                          | (for O-01, R-09, L-02) | M      |
| 2   | ⚠ Note titles              | A note can have a short title in its header, beside the buttons. The window title is the note's title or its first line, so Narrator and window lists can tell notes apart, and the rows are a named list. The Dashboard shows the title (decided in the chunk's plan).                                                                                                                                                                                                                                                                                                        | O-01, D-44             | M      |
| 3   | Dashboard list             | Drag to reorder, with its own sort ("Your order"). The list is virtualised and takes arrow keys.                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | L-02, L-01             | M      |
| 4   | ⚠ Reminders                | "Hide until…" a time: the note hides and comes back, in front, when it's due. Missed while the app was closed: it comes back at launch.                                                                                                                                                                                                                                                                                                                                                                                                                                        | R-09                   | M–L    |
| 5   | ⚠ Collapse to a strip      | A double-click on the header rolls a note up to its strip and back.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | R-01                   | M      |
| 6   | ⚠ Arrange and snap         | Notes snap to a grid or to each other while dragged, and "Tidy notes on this screen" lines them up.                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | R-11                   | M–L    |
| 7   | Text size keys and backups | Ctrl+= / Ctrl+- / Ctrl+0 change the app-wide text size. A daily backup to a folder you pick, keeping the last few.                                                                                                                                                                                                                                                                                                                                                                                                                                                             | R-03, R-04             | S–M    |
| 8   | 1.2.0                      | First, a code and bug audit of everything 1.2 changed (the owner asked for it), and fixes for what it finds. Then the version, release notes in `docs/release-notes/1.2.0.md`, and the installed 1.1 updates itself. The notes say 1.1 can't open notes once 1.2 has upgraded them. They also say that if you installed 1.1 to a folder other than the default, the update installs a second copy in the default folder: quit the app and delete the old folder, since Add or remove programs now lists only the new copy (the publisher changed to Wurks Studio, 2A chunk 1). |                        | S      |

**Why this order:** the migration first, so the backup format settles before anything depends on it. Titles next: they're the owner's item and touch the header that chunks 4–6 also use. Reminders, collapse and arranging each change how windows appear or move, so each gets its own ⚠ chunk and Win+D run.

## 1.3

Planned in detail when 1.2 ships, after a first Mac session.

### 2C: macOS

1. **Before any Mac time:** the CI job builds an ad-hoc signed universal `.dmg` and the Mac entry in `latest.json` (P-14). A research note on macOS window levels, the Accessory activation policy, Show Desktop and the open tao issues ([monitors-dpi.md](../../research/monitors-dpi.md)), like Phase 1's research notes. This can be pulled forward into 1.2's time.
2. **Mac session 1: first look.** Install the build through Open Anyway, as a stranger would (P-12), and run a checklist of everything the app does. The findings shape the chunks below.
3. **Chunks**, each ending in a Mac session:
   - Window levels and no Dock icon (P-01).
   - Show Desktop: do notes survive it, and how (P-07).
   - The default hotkey on a Mac, with the "does it type a character" check (P-08).
   - Monitors: names, coordinates and rescue, and what `home_monitor` is for (P-09, P-10).
   - Vibrancy behind notes (P-11).
   - 2B's window features on the Mac: titles, reminders, collapse, arranging.
4. **P-13** isn't a chunk: it's the borrowed-Mac arrangement above.

### 2D: Linux

X11 in full; on Wayland, document that apps can't force always-on-top (P-02). Packaging (AppImage, `.deb`) decided then. Much of it can be tried on this PC with WSLg or a VM.

### Release

1.3.0: install steps for all three platforms in the README and release notes (the rest of P-12), and the updater checked from one build to the next on each platform (the rest of P-14).

## 1.4

### 2E: Editing and safety

- Selecting and editing across rows (R-02) and row selection (R-08). Which approach, and whether R-08 is still needed once R-02 exists, is decided then.
- The SQL moves behind typed Rust commands, so no window can run arbitrary SQL before Phase 3 brings sign-in (the rest of P-15).
- A Mac session and a Linux run before the tag.

## Not in Phase 2

- Phase 3: sign-in, sync, pricing, tombstones and maybe a web editor (P-03 to P-06, W-01). Which of the backlog's Roadmap rows join it is decided when Phase 3 is planned.
- The backlog's other Roadmap rows, including code signing (R-06).
