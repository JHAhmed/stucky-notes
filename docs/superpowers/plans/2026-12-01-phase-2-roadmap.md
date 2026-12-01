# Phase 2 Roadmap

The order Phase 2 is built in. Agreed 2026-12-01. Each release gets its own detailed plans when we reach it, one per chunk, as in Phase 1 and 1.1.

**Spec:** the Phase 2 rows of [the backlog](../../backlog.md). Each chunk below names its rows by ID, and every Phase 2 row appears exactly once. Sign-in, sync and a web editor are Phase 3 ([ideas.md](../../ideas.md)).

## Theme

1.x made Stucky Notes solid on Windows. Phase 2 takes it to **macOS and Linux**, on a codebase that's tested and tidy first:

1. **1.2:** tests, clean-up and the small design fixes, on Windows.
2. **1.3:** macOS.
3. **1.4:** note features: titles, reminders, ordering, collapse, arranging.
4. **1.5:** Linux.
5. **1.6:** editing across rows, and the database moves behind Rust.

## Versions

- Phase 2 continues **1.2, 1.3, 1.4…**. There is no 2.0 for a platform.
- **1.x.y** for small updates and fixes between them (1.2.1, 1.2.2).
- One migration per release at most, as in 1.1: a migration ships in every installed copy from then on, so a release's new columns go in together.

## How we work

Same as 1.1:

- One chunk per branch, merged into `main` after review.
- Pure logic gets Vitest tests. From 1.2 chunk 2 on, the editor and the note page get DOM tests too.
- Window behaviour gets a manual run in `bun tauri dev`.
- ⚠ marks chunks that touch note windows, layers, focus or window size. Run the Win+D checklist after them (steps 1 and 5–8 of [audit 03's list](../../../audit/03-qol-polish-and-roadmap.md#wind-regression-checklist), and the Win+D-twice sequence).

### Working with a borrowed Mac

The Mac is a friend's Mac mini (M4, Apple Silicon), borrowed for a few hours at a time. So Mac time is for **running and checking**, never for waiting on builds or reading docs:

- **CI builds the Mac app.** From 1.2 chunk 1 on, every push to a branch compiles on GitHub's macOS runner, so Mac-only code (`#[cfg(target_os = "macos")]`) is at least compiled between sessions. From 1.3 on, it builds a `.dmg` to download at the start of a session.
- **Each Mac session has a written checklist**, made before it, and its results go into the chunk's plan the same day.
- **Use a separate macOS user account** on your friend's Mac. The app, its data and its Open Anyway approval then stay out of their account, and deleting the account afterwards removes all of it.
- If your friend agrees, macOS Screen Sharing can make short checks possible without borrowing the Mac. Not needed for the plan.
- Only Apple Silicon is tested. The app is a universal build, so it should run on Intel Macs; say so in the release notes rather than promising it.
- From 1.3 on, **every release needs a Mac session** before its tag, including 1.4–1.6.

## Releases

| Release | Theme              | Rows                                                                                    | Effort |
| ------- | ------------------ | --------------------------------------------------------------------------------------- | ------ |
| 1.2     | Groundwork         | Tests, the code findings, the small design fixes, a CSP. 43 rows. Chunks below.         | L      |
| 1.3     | macOS              | P-01, P-07, P-08, P-09, P-10, P-11, P-12, P-13, P-14                                    | L      |
| 1.4     | Note features      | O-01 with D-44, R-09, L-02, R-03, R-01, R-11, R-04, L-01                                | L      |
| 1.5     | Linux              | P-02                                                                                    | M      |
| 1.6     | Editing and safety | R-02 and R-08 (decided at the time), P-15's second half: SQL behind typed Rust commands | L      |

**Why this order:**

- **Groundwork before the port.** A port doubles the places things can break. Tests and the code findings first mean the macOS work starts from a codebase that says when something regresses.
- **Easy rows early.** 1.2 is mostly S-sized work, so it moves quickly and clears the list.
- **macOS straight after.** It's what Phase 2 is for, and Mac time is the scarce resource, so it gets a release of its own.
- **Note features after macOS**, so each one is built once for both platforms instead of being ported.
- **Linux after the features.** It's smaller, and much of it can be tried without borrowed hardware (WSLg on this PC, or a VM).
- **R-02 and R-08 last,** as decided: the biggest editing change, and it's undecided how to do it. P-15's second half sits with it because both reshape how the windows talk to the data, and it has to be done before Phase 3's sign-in.

## 1.2: Groundwork

Nothing new to see, apart from the design fixes. Everything below runs on Windows.

| #   | Chunk                         | Done when                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Rows                                                       | Effort |
| --- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- | ------ |
| 1   | CI and checks                 | Every push runs `check`, `test`, lint, `cargo test`, `clippy` and `cargo fmt --check`. Actions are pinned by SHA, `checkout` drops its token, the Rust version is pinned. A test compares the migrations folder with the list in `lib.rs`, and one checks each window's capabilities cover the APIs it calls. A compile-only macOS job runs too (the first half of P-14). The bundle names a publisher and copyright, and the app links its licences.                     | C-26, N-05, T-04, N-07                                     | M      |
| 2   | Editor tests and fixes        | RowEditor has DOM tests for Enter, Backspace, Delete, Tab, paste, drop and undo. With them: CRLF and `- [X]` parse, a pasted Markdown checklist becomes rows, two leading spaces survive a reload (or are documented), a drop goes through the rows, an image paste leaves the selection alone, and rows have accessible names.                                                                                                                                           | T-02, C-19, C-20, C-21, C-28                               | M      |
| 3   | ⚠ Windows and lifecycle       | The note page has lifecycle tests. Two quick opens of one note don't race; a note whose setup fails is destroyed and logged; Quit waits for every window to say it saved (up to 2 s); autostart's path is refreshed and dev builds use their own entry; notes shown unfocused drop to low memory; file dialogs have the Dashboard as parent; closed notes leave the watcher's list; the hotkey recorder can record the current hotkey. Updater and hotkey-fallback tests. | T-03, T-06, C-13, C-14, C-15, C-17, C-25, N-08, N-11, N-12 | M–L    |
| 4   | ⚠ The Win+D watcher           | The setting is cached instead of read from the store every tick, the z-order walk is capped, and the work stops while the setting is off. The "is the desktop raised" decision is tested against a fake z-order.                                                                                                                                                                                                                                                          | C-24, T-05                                                 | M      |
| 5   | Data and security             | Restore recomputes the merge on confirm and writes in one transaction. A Content Security Policy in every window (the first half of P-15). `noteBlur` is gone; `COLUMNS` uses `Object.hasOwn`.                                                                                                                                                                                                                                                                            | C-27, N-01, N-06, P-15 (CSP)                               | S–M    |
| 6   | Dashboard and Settings polish | Times follow the system locale with relative times, labels and a tooltip, and refresh while open; Settings lines up with Notes and its layer row reads plainly; segmented controls take arrow keys; hovered and selected rows differ; focus lands somewhere sensible after actions, and Escape in search only clears it; backup messages are plain; the slider is easy to hit; the Trash pane says how to edit; the search field has its own clear button.                | D-27, D-31, D-32, D-33, D-35, D-39, D-40, D-41, D-42, D-46 | M      |
| 7   | ⚠ Notes, tray and contrast    | Header labels and the pin's tooltip say what they do; the tray says "Open Dashboard" and "Quit Stucky Notes"; focus rings aren't clipped; the switch respects reduced motion; Contrast themes keep state and edges; a resize grip in the paper's corner; the build and DESIGN.md agree, and the dev design page shows every component.                                                                                                                                    | D-34, D-43, D-47, D-48, D-20, D-30, D-49, D-50, D-45       | M      |
| 8   | 1.2.0                         | Version, release notes in `docs/release-notes/1.2.0.md`, and the installed 1.1 updates itself.                                                                                                                                                                                                                                                                                                                                                                            |                                                            | S      |

**Why this order:** CI first, so every later chunk is checked on push. Tests come before or with the fixes they cover. Chunks 3 and 4 are the risky Rust ones, so they come while the list is fresh. The design fixes are last because they're the easiest to review in the running app, in one or two sittings.

## 1.3: macOS

Planned in detail when 1.2 ships, after a first Mac session. The outline:

1. **Before any Mac time:** the CI job builds an ad-hoc signed universal `.dmg` and the Mac entry in `latest.json` (P-14). A research note on macOS window levels, the Accessory activation policy, Show Desktop and the open tao issues ([monitors-dpi.md](../../research/monitors-dpi.md)), like Phase 1's research notes.
2. **Mac session 1: first look.** Install the 1.2 build through Open Anyway, as a stranger would (P-12), and run a checklist of everything the app does. The findings shape the chunks below.
3. **Chunks**, each ending in a Mac session:
   - Window levels and no Dock icon (P-01).
   - Show Desktop: do notes survive it, and how (P-07).
   - The default hotkey on a Mac, with the "does it type a character" check (P-08).
   - Monitors: names, coordinates and rescue, and what `home_monitor` is for (P-09, P-10).
   - Vibrancy behind notes (P-11).
   - Getting it to people: Mac install steps in the README and release notes, and the updater from one Mac build to the next (P-12, P-14).
4. **P-13** isn't a chunk: it's the borrowed-Mac arrangement above.

## 1.4 to 1.6

Planned when each is reached.

- **1.4, note features.** One migration for all of them: a title (O-01), a wake time for reminders (R-09) and a position for drag to reorder (L-02). A note's window title uses its title or its first line (D-44). Also text size from the keyboard (R-03, changing the app-wide setting), collapse to a strip (R-01 ⚠), arrange and snap (R-11 ⚠), scheduled backups (R-04), and a virtualised list with arrow keys (L-01). If it grows too big, split it in two, with the migration in the first.
- **1.5, Linux.** X11 in full; on Wayland, document that apps can't force always-on-top (P-02). Packaging (AppImage, `.deb`) decided then.
- **1.6, editing and safety.** Selecting and editing across rows (R-02) and row selection (R-08), decided then. The SQL moves behind typed Rust commands, so no window can run arbitrary SQL before Phase 3 brings sign-in (P-15).

## Not in Phase 2

- Phase 3: sign-in, sync, pricing, tombstones and maybe a web editor (P-03 to P-06, W-01). Which of the backlog's Roadmap rows join it is decided when Phase 3 is planned.
- The backlog's other Roadmap rows, including code signing (R-06).
