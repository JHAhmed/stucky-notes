---
title: Hide notes from Alt+Tab?
type: grilling
status: closed
assignee: claude
blocked_by: []
---

## Question

`skipTaskbar` removes the taskbar button but notes still show in Alt+Tab. With 20 notes open, Alt+Tab fills up with them. Hiding them needs the `WS_EX_TOOLWINDOW` style set through a small Win32 helper in Rust (see docs/research/frameless-windows.md). Do we want that in Phase 1?

## Resolution

**Yes, in Phase 1.** A small Rust helper sets `WS_EX_TOOLWINDOW` on note windows. Notes are reached through the tray and the hotkey.
