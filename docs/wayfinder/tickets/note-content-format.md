---
title: How note content is written and stored
type: grilling
status: open
assignee:
blocked_by: []
---

## Question

Notes hold plain text plus checklists, **including sub-tasks** (decided in round 1). Still open:

- Editing model: structured rows (each line is a row; Enter / Tab / Shift+Tab) vs. raw-text edit mode with a rendered view
- How deep sub-tasks nest
- How ticking a parent and its sub-tasks interact
- Any inline formatting (bold, links)?

Content is stored as Markdown-style text (`- [ ] task`, indented `- [ ] sub-task`) and parsed by our own small parser, not a Markdown library, because every note window loads the bundle.

## Answers so far (round 2)

- Editing: **structured rows**. Enter makes a new row, Tab indents, Shift+Tab outdents, Backspace on an empty row removes it, and clicking the box ticks it.
- **One level** of sub-tasks.
- Ticking a parent ticks its sub-tasks; unticking any sub-task unticks the parent. The parent shows an "n/m" count; there's no auto-tick.
- No inline formatting, except **clickable URLs** that open in the default browser (`opener` plugin).
- **Not every note is a checklist**, so there must be a way to toggle. Open: per note or per line, and what happens to content on conversion.
