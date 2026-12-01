---
title: How note content is written and stored
type: grilling
status: closed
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

## Resolution

Everything above, plus the toggle (round 3):

- The toggle is **per note**: a note is either Text or Checklist, switched from the header. Stored as a `kind` column (`text` / `checklist`) next to the content.
- **Text → Checklist:** each non-empty line becomes an unticked task.
- **Checklist → Text:** the words stay and the boxes go; sub-tasks keep their indent.
- **Links** (decided 2026-11-27, chunk 4): a plain click edits; **Ctrl+click opens** the URL in the default browser. Hovering a link shows "Ctrl+click to open".
- **Ctrl+X** (added 2026-11-28, chunk 4): with nothing selected it cuts the whole line, like VS Code. The line goes to the clipboard with a line break, so pasting it back makes a row of its own.
- **Two leading spaces** (decided 2026-12-01, Phase 2A chunk 2, audit C-19): in a text note, two spaces at the start of a top-level line are an indent. That's how the stored text reads back, so the editor indents the line as soon as it starts with two spaces, whether they're typed, pasted or left behind by an edit. A top-level line in a text note can't start with two spaces. Checklist items can, since their indent is in the `- [ ]` markup.
- **Reading other tools' lists** (2026-12-01, audit C-20): `\r\n` and `\r` line endings load as `\n`, and `[X]` counts as ticked (saved back as `[x]`). Pasting `- [ ]` / `- [x]` lines into a checklist makes items with their ticks and sub-tasks; in a text note they paste as written.
