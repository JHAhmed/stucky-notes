---
title: Closing, hiding, collapsing and deleting a note
type: grilling
status: open
assignee:
blocked_by: []
---

## Question

What does the × on a note do (hide or delete)? Is there a trash with restore? Can notes collapse to a strip? This defines the note states the schema stores and ties into the RAM fallback (hidden notes have no window).

Constraints from research:

- Tauri quits when the last window closes unless we stop it (`prevent_exit`). A tray app must do that, since hiding every note shouldn't quit the app.
- Hiding a window frees almost no memory; only closing (destroying) it does. So a "hidden" note should have no window at all.
