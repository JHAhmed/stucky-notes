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
