---
title: Export and import formats
type: grilling
status: closed
assignee:
blocked_by: []
---

## Question

What can be exported (Markdown per note, a full JSON backup) and whether a JSON backup can be imported back to restore.

## Resolution

Two exports: every note as a `.md` file in a folder the user picks, and one JSON backup file of everything. Only the JSON backup can be imported back, to restore. Markdown is export-only.

## Built (chunk 8, 2026-11-28)

- **Markdown export** writes into a new folder, "Stucky Notes export 2026-11-28 1432", inside the folder you pick, so it never overwrites your files. One `.md` per note outside the Trash, named after its first line and cleaned up for Windows.
- **Backup** is one JSON file of every note, the Trash included.
- **Restore merges:** notes the app doesn't have are added, a newer copy (by last edit) replaces the app's, and a tie or an older copy is ignored. Nothing is deleted. It asks first, and visible restored notes open.
