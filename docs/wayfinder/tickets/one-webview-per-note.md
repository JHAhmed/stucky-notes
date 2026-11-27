---
title: Commit to one webview per note?
type: grilling
status: closed
assignee:
blocked_by: [webview-ram-spike]
---

## Question

Given the spike's numbers, do we keep one webview per note as-is, apply the "only visible notes own a window" fallback, or rethink?

Options from research (docs/research/webview2-memory.md):

- Keep as-is if the spike lands under budget
- `MemoryUsageTargetLevel = Low` on unfocused notes
- Destroy windows for hidden notes (already the agreed fallback)
- Last resort: one transparent window per monitor drawing several notes

## Resolution

Keep **one webview per note**, with two levers on top:

- A note switches to `MemoryUsageTargetLevel = Low` when it loses focus and back to Normal when it gains focus.
- Hidden notes have no window at all: × destroys it (see "Closing, hiding, collapsing and deleting a note").

No renderer-limit flag: it's unsupported in production and couples notes' crashes. Still to check when the note window is built: whether the first click or keystroke in an idle (Low) note lags noticeably. If it does, keep the most recently used few notes at Normal.
