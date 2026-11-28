# Ideas parking lot

Ideas we've deliberately set aside. They aren't planned for any phase. Revisit them when one starts to look useful.

## Collapse a note to a strip

A note could roll up into a thin strip showing only its first line, then expand again on click. It was set aside during Phase 1 planning because it touches resizing, layout and the design, and its value wasn't clear yet.

## Undo across rows

Ctrl+Z that also undoes structural edits in a checklist: deleted rows, indents and outdents, ticking. Phase 1 only has the webview's built-in undo inside a single line. Set aside in round 4 because a proper undo history is a chunk of work of its own.

## Selecting and editing across rows

Drag-selecting over several rows, then deleting, typing over or cutting the lot. Each row is its own editable line (chunk 4), so today a selection can't cross a row edge. Supporting it means rebuilding the editor's surface as one editable area for the whole note, or adopting an editor engine such as ProseMirror or Lexical. The row model (`src/lib/rows.ts`) and the stored format would stay. Raised 2026-11-28 after chunk 4 and set aside for now; it pairs naturally with "Undo across rows", since both need the editor to own every edit.

## Sync and other platforms (Phase 2)

From the original plan in the README, moved here on 2026-11-28. Phase 1 keeps the schema ready for it (UUIDs, `updated_at`, soft deletes).

- Optional sign-in with Better Auth on Cloudflare (Workers + D1).
- Cloud sync: the local database stays the source of truth. Push and pull changes; when two copies conflict, the newer edit wins.
- Free for now; work out pricing later.
- macOS: set the native window level and hide the Dock icon (Accessory activation policy).
- Linux: X11 works fully. On Wayland, apps can't force always-on-top, so document that limitation.

## Collaboration (Phase 3)

From the original plan in the README, moved here on 2026-11-28. Only once basic sync is stable.

- Shared to-do lists.
- Needs proper conflict handling (look at Yjs), invites, permissions and real-time updates.
