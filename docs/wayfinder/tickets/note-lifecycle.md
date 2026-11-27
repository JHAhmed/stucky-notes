---
title: Closing, hiding, collapsing and deleting a note
type: grilling
status: closed
assignee: claude
blocked_by: []
---

## Question

What does the × on a note do (hide or delete)? Is there a trash with restore? Can notes collapse to a strip? This defines the note states the schema stores and ties into the RAM fallback (hidden notes have no window).

Constraints from research:

- Tauri quits when the last window closes unless we stop it (`prevent_exit`). A tray app must do that, since hiding every note shouldn't quit the app.
- Hiding a window frees almost no memory; only closing (destroying) it does. So a "hidden" note should have no window at all.

## Resolution

- **× hides** a note. It stays in the Dashboard, and "Show all" brings it back. A hidden note has **no window** (destroyed, not hidden), which is the RAM fallback for free.
- **Delete** is a separate action that moves the note to a **Trash** you can restore from, emptied manually (soft delete via `deleted_at`).
- **No collapse** in Phase 1. Parked in docs/ideas.md.
- The app keeps running with zero windows open (`prevent_exit`); only "Quit" in the tray exits.
