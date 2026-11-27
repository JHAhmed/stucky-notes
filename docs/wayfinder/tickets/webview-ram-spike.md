---
title: Measure 30 note windows
type: prototype
status: closed
assignee: claude
blocked_by: [install-rust, research-webview2-memory, research-frameless-windows]
---

## Question

Throwaway spike: a bare Tauri app that opens 30 frameless, transparent windows. Measure total RAM in a release build against the budget in "RAM budget for open notes".

## Resolution

Measured on 2026-11-27: Windows 11 (26300), Tauri 2.12.7, release build. The code is on the throwaway branch `spike/webview-ram`: `src-tauri/src/lib.rs`, `src/routes/note/[id]/+page.svelte` and `spike/measure.ps1`. Each note window is 220×220, frameless and transparent, with a header and a 7-row checklist. Numbers are totals over the app and every WebView2 process it spawned, taken 30 s after launch.

**Private working set**, which is what Task Manager shows (private bytes in brackets):

| Windows |        Default | `MemoryUsageTargetLevel=Low` | `--renderer-process-limit=2` |
| ------: | -------------: | ---------------------------: | ---------------------------: |
|       1 |    87 MB (178) |                  17 MB (154) |                  80 MB (172) |
|       5 |   166 MB (303) |                  18 MB (295) |                 131 MB (264) |
|      10 |   256 MB (491) |                  11 MB (463) |                 203 MB (404) |
|      20 |   438 MB (836) |                  14 MB (827) |                 329 MB (646) |
|      30 | 643 MB (1,199) |               330 MB (1,364) |                 456 MB (892) |

- **Default:** about 68 MB fixed plus **about 19 MB per note**. 20 visible notes come in about 10% over the 400 MB budget, and there is one renderer process per note.
- **Low:** RAM in use drops to almost nothing, but private bytes stay the same. WebView2 moves idle notes' memory into Windows' compressed memory and page file, not freeing it, so a note may lag briefly when used again. The 30-window jump to 330 MB is unexplained; possibly WebView2 stops trimming under that load. Not yet checked: how a note feels when you click into it after Low.
- **Renderer limit 2:** not a hard cap. WebView2 packed about 2 notes per renderer (16 renderers for 30 notes), about 12.5 MB per note. Microsoft says browser flags aren't for production, and a crash takes both notes in a renderer down.
- **Hidden notes:** not measured. The research says only destroying a window frees its memory, which matches the agreed "× destroys the window".
