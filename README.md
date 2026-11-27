# Stucky Notes: Plan

Sticky notes that actually stick to your screen. They look like real sticky notes by default, and the look is customizable.

**Stack:** Tauri 2 + SvelteKit (`adapter-static`, SSR off). Windows first, then macOS and Linux.

---

## Phase 1: Local MVP (Windows)

**Core**

- Each note is its own frameless, transparent window
- Pin a note on top (`alwaysOnTop`) or keep it on the desktop
- Hidden from the taskbar (`skipTaskbar`), so the app lives in the system tray
- Tray menu: New note, Show all, Dashboard, Settings, Quit
- Starts on boot (`tauri-plugin-autostart`), offered as an opt-in during first-run setup
- No sign-in required

**Storage** (in the app data folder)

- SQLite (`tauri-plugin-sql`) for notes. Each note's position, size and pin state go in its own row
- JSON (`tauri-plugin-store`) for settings and theme

**Must-haves**

- Global hotkey for a new note (`tauri-plugin-global-shortcut`)
- Single instance (`tauri-plugin-single-instance`)
- Multi-monitor and DPI handling: save which monitor each note is on, and pull notes back into view if that monitor is gone
- Test RAM use with 20 to 30 notes open before committing to one webview per note
- Schema ready for sync: UUIDs, `updated_at`, soft deletes
- Decide on rich text vs. plain text now
- Decide how notes behave on Show Desktop (Win+D). Making them survive it needs Win32 work (WorkerW); test it on every Windows build you support

**Small notes**

- Code signing, to avoid the SmartScreen warning
- `tauri-plugin-updater` from day one
- Export to Markdown/JSON

---

## Phase 2: Sync + Cross-platform

- Optional sign-in: Better Auth on Cloudflare (Workers + D1)
- Cloud sync: the local DB stays the source of truth; push and pull changes, and when two copies conflict the newer edit wins
- Free for now; work out pricing later
- macOS port: set the native window level, hide the Dock icon (Accessory policy)
- Linux port: X11 works fully. On Wayland, apps can't force always-on-top, so document that limitation

---

## Phase 3: Collaboration

- Shared to-do lists
- Needs: proper conflict handling (look at Yjs), invites, permissions, real-time updates
- Build this only once basic sync is stable
