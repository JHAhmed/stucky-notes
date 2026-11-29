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

## Outcome (chunk 10, 2026-11-29)

Reversed before 1.0: the author uses Win+D constantly, so it was spiked first and shipped in 1.0. Rainmeter-style, never WorkerW reparenting: notes can't be minimised, and desktop notes go on top while Show Desktop has the desktop raised. "Keep notes on screen with Win+D" in Settings → General turns it off; it starts on. See docs/research/show-desktop.md, Spike outcome.
