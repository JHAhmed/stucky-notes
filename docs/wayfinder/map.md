---
title: 'Stucky Notes: Phase 1 map'
label: wayfinder:map
---

## Destination

Phase 1 (the local Windows MVP) with every decision made, turned into an ordered chunk plan we can build and review one chunk at a time.

## Notes

- **Stack:** Tauri 2 + SvelteKit 3 as a static SPA (`adapter-static`, `ssr = false`), Bun, Windows 11.
- **Skills:** grilling tickets use `grilling`; research tickets use `research`; anything touching `.svelte` files uses `svelte-core-bestpractices` / `svelte-code-writer`.
- **Standing preferences:**
  - The author is new to Tauri: explain each step and the Tauri concept behind it.
  - Keep the code plain and easy to follow. Comment only where something is Tauri-specific.
  - No UI work before `DESIGN.md` exists. The author writes it.
  - The landing page lives in a separate repo.
- **Tracker (local markdown):**
  - Tickets live in `docs/wayfinder/tickets/`. Frontmatter holds `type`, `status` (open/closed), `assignee` (the claim) and `blocked_by` (ticket slugs).
  - The frontier is every open, unassigned ticket whose blockers are all closed.
  - Research findings go to `docs/research/` on `main`, not to throwaway branches, because parallel agents share one checkout.

## Decisions so far

- [RAM budget for open notes](tickets/ram-budget.md): about 400 MB at 20 notes; fallback is that only visible notes own a window
- [Supported Windows versions](tickets/supported-windows.md): Windows 11 only
- [Who the first release is for](tickets/first-audience.md): author and friends first; code signing deferred, updater early
- [How much memory each WebView2 window costs](tickets/research-webview2-memory.md): ~75 MB fixed + 15–30 MB per note; the 400 MB budget is at risk; hiding frees nothing, destroying does
- [Frameless, transparent, layered note windows on Windows](tickets/research-frameless-windows.md): works with `shadow:false` + `noRedirectionBitmap`; corners in CSS; Alt+Tab needs Win32; save on every change
- [Surviving Show Desktop (Win+D)](tickets/research-show-desktop.md): no API, fragile across builds; later, Rainmeter-style, never via WorkerW reparenting
- [Monitors and DPI in Tauri 2](tickets/research-monitors-dpi.md): store physical px + scale; monitor names aren't stable; rescue placement as a pure function
- [Install the Rust toolchain](tickets/install-rust.md): Rust 1.100, MSVC toolchain
- [Window layer modes per note](tickets/window-layers.md): two modes (on top / on desktop), new notes start on desktop, pin icon in the header
- [Closing, hiding, collapsing and deleting a note](tickets/note-lifecycle.md): × hides (window destroyed), delete goes to a restorable Trash, no collapse, app survives zero windows
- [Where a new note appears, and the default hotkey](tickets/new-note-placement.md): next to the cursor, focused; Ctrl+Alt+N, changeable
- [Hide notes from Alt+Tab?](tickets/hide-from-alt-tab.md): yes, via `WS_EX_TOOLWINDOW`
- [Multi-window plumbing and version compatibility](tickets/research-multi-window.md): `note-*` capabilities, windows created from Rust, single-statement SQL writes, event-based sync; tauri 2.12.x
- [How note content is written and stored](tickets/note-content-format.md): structured rows, one level of sub-tasks, clickable URLs; per-note Text/Checklist toggle stored as `kind`
- [What the Dashboard and Settings windows hold](tickets/dashboard-and-settings.md): all notes with search, show/hide, delete and a Trash tab; hotkey, start on boot, default layer, export/import
- [Export and import formats](tickets/export-import.md): Markdown per note (export only) and a JSON backup that can be restored
- [Where app updates are published](tickets/updater-hosting.md): GitHub Releases from the public repo, built by a GitHub Action
- [Measure 30 note windows](tickets/webview-ram-spike.md): ~68 MB + ~19 MB per note (438 MB at 20); Low cuts RAM in use to near zero but only pages it out
- [Commit to one webview per note?](tickets/one-webview-per-note.md): yes; Low on unfocused notes, hidden notes have no window
- [Behaviour details before the build plan](tickets/behaviour-details.md): notes return home when a monitor comes back; built-in undo only; 260×260 default; tray menu; System/Light/Dark theme
- [Editing a note from the Dashboard](tickets/dashboard-editing.md): side pane beside the list; the focused window edits, saves at once and tells the others via `note:changed`
- [What happens on first launch](tickets/first-run.md): welcome window with the hotkey, opt-in start-on-boot, one sample note
- [Note transparency and translucency](tickets/note-transparency.md): an opacity slider for whole notes (solid while in use) and a frosted-blur toggle, in Settings; the blur needs a spike first

## Not yet specified

- **Storage schema:** specified in the [chunk 2 plan](../superpowers/plans/2026-11-27-chunk-2-storage.md#schema).
- **Build order:** done: [Phase 1 Roadmap](../superpowers/plans/2026-11-27-phase-1-roadmap.md). Each chunk gets its own detailed plan when it starts.

## Out of scope

- Phase 2: sign-in, cloud sync, macOS and Linux ports. Phase 1 only keeps the schema sync-ready.
- Phase 3: collaboration and shared lists.
- The landing page (separate repo).
- [Surviving Win+D](tickets/desktop-notes-survive-win-d.md): planned for after Phase 1, then pulled into 1.0 (chunk 10). Rainmeter-style, behind a setting that starts on.
- Ideas set aside with no phase, such as collapsing a note to a strip: [docs/ideas.md](../ideas.md).
