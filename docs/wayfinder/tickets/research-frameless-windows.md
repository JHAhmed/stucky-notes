---
title: Frameless, transparent, layered note windows on Windows
type: research
status: closed
assignee: claude
blocked_by: []
---

## Question

What works and what breaks on Windows 11 with Tauri 2 windows that are frameless, transparent and hidden from the taskbar: dragging, resizing without OS borders, shadows, rounded corners, and switching `alwaysOnTop` / `alwaysOnBottom` per window at runtime?

Findings: docs/research/frameless-windows.md

## Resolution

- Config: `decorations:false`, `transparent:true`, `shadow:false`, `noRedirectionBitmap:true` (avoids the white flash), plus a transparent `html, body`. Corners and shadow are drawn in CSS.
- Drag with `data-tauri-drag-region` (`"deep"` covers a whole subtree). Undecorated windows keep native resize borders; a corner grip can use `startResizeDragging`. Both need explicit permissions.
- On top / on desktop: clear the old flag **before** setting the new one, in one Rust command. A clicked desktop note gets keyboard focus but stays under other windows.
- `skipTaskbar` doesn't hide notes from Alt+Tab. That needs `WS_EX_TOOLWINDOW` set through Win32 (new ticket: "Hide notes from Alt+Tab?").
- Windows shutdown kills the process with no async JS, so **save on every change**, never on exit. Window creation must happen in `async` commands.
