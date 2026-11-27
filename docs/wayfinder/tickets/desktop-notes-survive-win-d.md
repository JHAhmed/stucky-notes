---
title: Should desktop notes survive Win+D?
type: grilling
status: closed
assignee:
blocked_by: [research-show-desktop, window-layers]
---

## Question

Given how fragile WorkerW turns out to be, does surviving Win+D go into Phase 1, a later release, or nowhere?

## Resolution

Not in Phase 1. In Phase 1, desktop notes hide on Win+D like Microsoft Sticky Notes. Surviving Win+D is the first item after Phase 1: prototype it Rainmeter-style on current Windows builds, then ship it behind a setting. Never via WorkerW reparenting. See docs/research/show-desktop.md.
