# Ideas parking lot

Ideas we've deliberately set aside. They aren't planned for any phase. Revisit them when one starts to look useful.

## Collapse a note to a strip

A note could roll up into a thin strip showing only its first line, then expand again on click. It was set aside during Phase 1 planning because it touches resizing, layout and the design, and its value wasn't clear yet.

## Undo across rows

Ctrl+Z that also undoes structural edits in a checklist: deleted rows, indents and outdents, ticking. Phase 1 only has the webview's built-in undo inside a single line. Set aside in round 4 because a proper undo history is a chunk of work of its own.

## Selecting and editing across rows

Drag-selecting over several rows, then deleting, typing over or cutting the lot. Each row is its own editable line (chunk 4), so today a selection can't cross a row edge. Supporting it means rebuilding the editor's surface as one editable area for the whole note, or adopting an editor engine such as ProseMirror or Lexical. The row model (`src/lib/rows.ts`) and the stored format would stay. Raised 2026-11-28 after chunk 4 and set aside for now; it pairs naturally with "Undo across rows", since both need the editor to own every edit.
