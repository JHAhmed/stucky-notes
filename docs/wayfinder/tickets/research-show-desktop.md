---
title: Surviving Show Desktop (Win+D)
type: research
status: closed
assignee: claude
blocked_by: []
---

## Question

Can a Tauri 2 window survive Win+D, either by parenting it into the desktop's WorkerW window or another technique? How fragile is that across Windows 11 builds, what breaks (focus, input, DPI), and how do existing apps do it?

Findings: docs/research/show-desktop.md

## Resolution

- Win+D minimizes windows and then raises the desktop. `alwaysOnBottom` notes get covered even with `minimizable:false`.
- No API exists for this; every technique relies on undocumented Explorer internals. Reparenting into WorkerW kills input and focus and breaks on Explorer restart: never.
- Rainmeter's approach (watch for the desktop being raised, make the widgets topmost while it is) fits notes. But 24H2 broke Rainmeter for ~10 months, and 25H2 still has reports.
- Recommendation: **later, not Phase 1**, behind a setting, after a prototype on current builds. Microsoft Sticky Notes doesn't survive Win+D either.
