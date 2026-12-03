# Stucky Notes

Sticky notes for Windows 11 that live on your desktop. Each note is its own small window: keep it on the desktop under everything, or pin it on top.

It runs locally, with no account and no sync.

Website: [stucky.wurks.studio](https://stucky.wurks.studio)

## Features

- Text notes and checklists with one level of sub-tasks, clickable links and six paper colours
- Short titles, and "Hide until…" a time, when the note comes back in front
- Notes snap to each other and the screen's edge, and "Tidy notes" lines them up
- Undo and redo for every edit in a note, and checklists that can hide their ticked items
- Each note is its own window: pin it on top, or keep it on the desktop, where it stays through Win+D
- Ctrl+Alt+N opens a new note under the mouse cursor, from any app
- A Dashboard that lists every note, with search, sorting, a colour filter, show and hide, an editor pane and a Trash you can undo from
- Settings for theme, text size, note opacity, the new-note shortcut, colour and layer, and starting with Windows
- Markdown export, JSON backup and restore, and a daily backup to a folder you pick
- Keyboard shortcuts throughout, listed in the app (Ctrl+/ in the Dashboard)
- Lives in the system tray; notes reopen where you left them, and move onto a screen you have when a monitor is unplugged
- Updates itself from GitHub Releases

## Install

Download the newest `-setup.exe` from [stucky.wurks.studio](https://stucky.wurks.studio) or [Releases](https://github.com/JHAhmed/stucky-notes/releases). The app isn't code-signed yet, so Windows SmartScreen warns about it: choose **More info**, then **Run anyway**. No admin rights are needed.

## Development

You need [Bun](https://bun.sh), [Rust](https://rustup.rs) (MSVC toolchain) and the WebView2 runtime that ships with Windows 11.

```sh
bun install
bun tauri dev      # run the app
bun run test       # unit tests
bun run check      # type check
bun run lint       # Prettier and ESLint
```

The frontend is SvelteKit, built as a static single-page app; the desktop side is Tauri 2 (`src-tauri`). Notes are stored in SQLite in the app data folder.

A dev build and an installed copy can't run at the same time: they share one data folder and one running-copy lock. Quit the installed copy from the tray first. The dev build keeps its notes in `notes-dev.db`, apart from your real ones.

## Docs

- [DESIGN.md](DESIGN.md): the design system
- [Phase 1 roadmap](docs/superpowers/plans/2026-11-27-phase-1-roadmap.md) and [1.1 roadmap](docs/superpowers/plans/2026-11-29-1.1-roadmap.md): what's built
- [Phase 2 roadmap](docs/superpowers/plans/2026-12-01-phase-2-roadmap.md): what comes next: stages 2A to 2E, shipped as 1.2, 1.3 and 1.4
- [Release notes](docs/release-notes/): from 1.1.0 on
- [Releasing](docs/releasing.md): cutting a release
- [Ideas](docs/ideas.md): set aside for later, and Phase 3: sign-in, sync and a web editor
- [Backlog](docs/backlog.md): everything still open after 1.1, each marked Phase 2 or later

## Licence

GNU General Public License v3.0. See [LICENSE](LICENSE).
