---
title: How much memory each WebView2 window costs
type: research
status: closed
assignee: claude
blocked_by: []
---

## Question

How does WebView2 share processes between windows of one Tauri 2 app, and roughly what does each extra window cost in RAM? What settings or patterns lower it?

Findings: docs/research/webview2-memory.md

## Resolution

- All note windows share one browser process, one GPU process and the utility processes, **as long as every window uses identical WebView2 options**. Each window still gets its own renderer process.
- Rough cost: about 65–80 MB fixed, plus **15–30 MB per real note window**. At 20 notes that's ~400–700 MB, so the 400 MB budget is at risk.
- Hiding a window frees ~nothing; only destroying it frees the renderer. `MemoryUsageTargetLevel = Low` on unfocused notes is the best lever for notes that stay visible, reached through `with_webview` and a COM call.
- Measure the **private working set** summed over the app process and its `msedgewebview2.exe` children. The research doc has a PowerShell script for this.
- Last-resort fallback: one transparent window per monitor that draws several notes.
