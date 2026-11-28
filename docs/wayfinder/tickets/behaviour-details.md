---
title: Behaviour details before the build plan
type: grilling
status: closed
assignee:
blocked_by: []
---

## Question

Round 4: what happens when a monitor comes back, undo, note size, the tray icon and the theme setting.

## Resolution

- **Monitors:** a note on an unplugged monitor is moved onto a remaining screen. It keeps its "home" rect and goes back there when that monitor reappears. Moving a rescued note by hand makes the new spot its home. The monitor is identified by its physical position and size, because `Monitor.name` isn't stable (docs/research/monitors-dpi.md).
- **Undo:** Phase 1 has the webview's built-in undo while typing in a line. Undoing structural edits (deleted rows, indents) is parked in docs/ideas.md.
- **Size:** new notes start at 260×260 and can't shrink below 200×160 (DESIGN.md's value, chosen on 2026-11-27 over this round's 180×120). The window is a few pixels larger than the visible note, leaving room for the shadow in DESIGN.md.
- **Tray:** left-click opens the Dashboard. The right-click menu has New note, Dashboard, Settings, Show all notes, Hide all notes and Quit.
- **Theme:** System / Light / Dark in Settings, System by default. It applies to the Dashboard, Settings and every note.
- **Launch and the tray** (decided 2026-11-28, chunk 5): launch shows notes only; the main window opens from the tray. Settings joins the tray menu in chunk 8 (done: it opens the Dashboard on Settings). A second launch is stopped, and the running copy opens its main window.
- **Monitor changes** (chunk 5): Rust compares the monitor list every 2 seconds, because tao has no display-change event. A move made while the note is focused sets its home; moves by the app or Windows don't.
