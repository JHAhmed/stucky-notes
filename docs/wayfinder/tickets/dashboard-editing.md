---
title: Editing a note from the Dashboard
type: grilling
status: closed
assignee:
blocked_by: []
---

## Question

Notes can be edited from the Dashboard as well as from their own window (decided in round 4). Still open: where the editor sits in the Dashboard, and what happens when the same note is open in both places.

## Answers so far

- The Dashboard can edit any note's text, hidden or visible, using the same editor component as the note window.

## Resolution

- **Where:** clicking a row opens the note in a **side pane** beside the list, on the note's own paper colour, using the same editor component as the note window. The Dashboard window is wider to fit it. Clicking a row never opens the note's own window; the row's show/hide button does that.
- **Same note open twice:** the focused window is the one editing. Every change is saved within a fraction of a second (one UPSERT) and announced with a `note:changed` event that carries the sender's label. An unfocused window that hears the event reloads that note. A window that loses focus saves at once, so it never holds unsaved text while another window types.
- **Room for the pane** (decided 2026-11-28, chunk 7): the sidebar collapses to an icon rail, by hand or automatically while the pane is open below 1040px.
