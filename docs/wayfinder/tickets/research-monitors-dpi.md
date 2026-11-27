---
title: Monitors and DPI in Tauri 2
type: research
status: closed
assignee: claude
blocked_by: []
---

## Question

How do we save which monitor a note is on, and restore it safely? Are monitor identifiers stable across reboots and re-plugging? Logical vs physical coordinates, mixed-DPI setups, and detecting off-screen windows.

Findings: docs/research/monitors-dpi.md

## Resolution

- Store **physical** outer position and inner size, plus the scale factor at save time.
- `Monitor.name` (`\.\DISPLAYn`) is not stable. A robust key is the device path from Win32 (`EnumDisplayDevicesW`); a cheaper fallback is size + scale. The key only picks a target; the real test is "is the drag strip inside some monitor's work area?"
- Create note windows hidden, set position, then size, then show. Write the rescue placement as one pure, unit-tested function.
- Save moves and resizes from Rust's `on_window_event`, debounced ~400 ms per window.
- Consider a **home** rect (last spot the user chose) and a **current** rect, so undocking a laptop doesn't lose where notes lived.
