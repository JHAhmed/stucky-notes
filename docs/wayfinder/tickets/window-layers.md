---
title: Window layer modes per note
type: grilling
status: closed
assignee: claude
blocked_by: []
---

## Question

Each note chooses its own layer (decided in round 1): **on top** (`alwaysOnTop`, stays above other apps) or **on desktop** (`alwaysOnBottom`, sits under everything like a widget). Ideally "on desktop" notes also survive Win+D. Still open:

- Two modes, or a third "normal window" mode?
- Default mode for a new note
- How the user switches modes (note header control, context menu, both)

Whether surviving Win+D makes it into Phase 1 is its own ticket: "Should desktop notes survive Win+D?"

## Resolution

- **Two modes only:** on top and on desktop. No "normal window" mode, since with no taskbar button a covered note would be hard to get back to.
- **New notes default to on desktop.**
- Switch with a **pin icon in the note's header**.
- Implementation constraint (research): one Rust command clears the old flag before setting the new one.
