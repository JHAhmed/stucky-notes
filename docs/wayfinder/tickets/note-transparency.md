---
title: Note transparency and translucency
type: grilling
status: closed
assignee: claude
blocked_by: []
---

## Question

The author wants notes to be able to fade into the desktop: a transparency slider in Settings, plus a toggle for translucency. What fades, when does it apply, and what does "translucency" mean? DESIGN.md said notes are never translucent, so this reverses an earlier rule.

## Resolution

Decided 2026-11-27, added to Phase 1 (built in chunk 8, Settings).

- **One slider in Settings** sets every note's opacity. The **whole note** fades: paper, text and buttons together, like a window's opacity in Windows.
- **Solid while in use:** a note goes fully opaque while the pointer is over it or it has focus, and returns to the slider's value when you leave it.
- **The translucency toggle means a frosted blur:** whatever is behind the note shows through blurred, like Windows' acrylic glass.
- **Defaults (proposed, not yet confirmed):** the slider runs from 30% to 100% and starts at 100%; the blur starts off. The 30% floor keeps a note from vanishing.
- **Open:** the blur needs a spike before chunk 8. Windows applies acrylic to the whole square window, but our notes are rounded paper inside an 8px transparent margin, so the blur may show as a square box around the note. If it can't follow the note's shape, the toggle is dropped or redesigned.
- How it's built: the window is already transparent, so opacity is CSS `opacity` on the note. The research found that Windows ignores partial alpha on the window itself (docs/research/frameless-windows.md §1), so CSS is the only way anyway.

## Outcome (chunk 8, 2026-11-28)

- **Opacity shipped as decided:** 30% to 100% in steps of 5, starting at 100%. The whole note fades and turns solid under the pointer or with focus.
- **Frosted blur is filed for later.** Spike 1 (Tauri's acrylic effect) blurred the whole square window around the rounded paper. Spike 2 followed docs/research/rounded-acrylic.md: the window became exactly the paper and Windows 11 rounded it, which clipped the blur to the corners, leaving a very thin border. In every variant, including a trick to keep the window drawn as active, the acrylic turned solid as soon as the note lost focus, and notes are unfocused most of the time. CSS `backdrop-filter` can't see the desktop. The look the author wants is closer to `bg-white/80 backdrop-blur-md` over whatever is behind the note. Revisit if Windows or WebView2 gains a backdrop that stays live while inactive.
