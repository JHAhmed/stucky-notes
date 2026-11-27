---
title: Commit to one webview per note?
type: grilling
status: open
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
