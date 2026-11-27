---
title: RAM budget for open notes
type: grilling
status: closed
assignee: claude
blocked_by: []
---

## Question

How much memory is acceptable with many notes open, and what do we do if one webview per note blows past it?

## Resolution

- Target: about **400 MB total with 20 notes open** (production build, measured in Task Manager).
- Fallback if we go over: **only visible notes own a window**. Hidden notes have no webview; showing one creates its window again. The one-window-per-note architecture stays.
