---
title: What happens on first launch
type: grilling
status: closed
assignee:
blocked_by: []
---

## Question

What a new user sees the first time: a welcome window, the start-on-boot opt-in, the hotkey, a sample note.

## Resolution

A small welcome window that shows the new-note hotkey and a "Start Stucky Notes when Windows starts" checkbox, unticked (opt-in). One sample note explaining the basics is created.

## Built (chunk 9, 2026-11-29)

- **First run** is a `welcomed` flag in `settings.json`. Rust opens the welcome window at launch until it's set. The flag is set once the sample note exists, so every PC sees the welcome once, even one that already has notes.
- **The welcome window** shows the current hotkey, says the notes live on the desktop and the tray icon opens the Dashboard, and points at the sample note. "Start Stucky Notes when Windows starts" is a switch, off. "Get started" closes the window.
- **The sample note** is a checklist of things to try (the hotkey, dragging, the buttons, pinning, colour, ticking, a sub-task with Tab, the Dashboard), in the colour and layer for new notes, beside the welcome window.
