# 2B chunk 2: Note titles, implementation plan

> Built step by step in-session, one task at a time. Each change gets a test that fails first, where the code can be tested.

**Goal:** A note can have a short title, and every note has a name the rest of Windows can read.

- The title sits centred in the note's header. You add it from More actions and rename it with a double-click.
- The Dashboard shows a titled note by its title, sorts A–Z by it, and finds it in search. The Dashboard's pane can rename it too.
- Each note window is called by its title or first line ("Groceries - Stucky Notes"), not "Note", so Narrator and window lists can tell notes apart.
- A note's rows are a named list, and each row says where it is ("Task 3 of 8").

**Spec:** [the Phase 2 roadmap](2026-12-01-phase-2-roadmap.md), 2B chunk 2. Backlog rows O-01 and D-44 in [docs/backlog.md](../../backlog.md). D-44's finding and its window-title copy are in [audit 01](../../../audit/01-design-and-ux.md#d-44-every-note-is-called-note). [audit/DECISIONS.md](../../../audit/DECISIONS.md) was read first: D-08 (the 20px header) and D-34 (the header's buttons, with colour in the menu) constrain this chunk. The `title` column came in [chunk 1](2026-12-02-2b-chunk-1-migration.md).

**⚠ A note-window chunk.** The header changes, and the window's title changes as you type. The Win+D checklist runs before merge: steps 1 and 5–8 of [audit 03's list](../../../audit/03-qol-polish-and-roadmap.md#wind-regression-checklist), and the Win+D-twice sequence.

**Not in this chunk:**

- Collapsing a note (chunk 5). It needs its own gesture: the header's double-click now opens the title (owner's hand check); see Decisions.
- A title in the tray, or in the "Hide until…" menu (chunk 4).
- Undo for a title. The text field has its own undo while you type; a saved rename isn't a step in the note's Ctrl+Z history.

## Where things stand (checked 2026-12-02)

- **The `title` column** exists (`0003`, chunk 1). `Note.title` is a string, `''` for none; `updateNote(db, id, { title })` saves it and moves `editedAt`. Backups carry it. Nothing shows it yet.
- **The note header** (`src/routes/note/[id]/+page.svelte`, lines 461–504): a `flex justify-between` row, 20px (`h-5`), `data-tauri-drag-region="deep"`. Left: the kind toggle. Right, 4px apart: the pin, `NoteMenu` (colour swatches, Hide/Show completed, Duplicate, Show in Dashboard, Move to Trash) and Hide note. Both groups fade (`fade`) unless the window has focus or the pointer is over the note.
- **Double-click on the header** does nothing today: `notes.rs` builds note windows with `.maximizable(false)` so Tauri's drag script can't maximise them.
- **The window title** is `.title("Note")` in `build_note_window` (`src-tauri/src/notes.rs`, line 116) for every note. `capabilities/notes.json` has no `allow-set-title`.
- **Sync:** the note page's `persist(changes)` saves and calls `announceChange`. Its `reload()` takes the fresh note from the database whenever another window changed it, so a rename in the Dashboard reaches the open note.
- **The Dashboard pane** (`src/lib/ui/NotePane.svelte`): a 320px paper with the same 20px header. Left: the kind toggle and `ColorPicker`. Right: Bring to front, `NoteMenu` (checklists only, with Hide/Show completed), Close. No drag region.
- **The Dashboard list:** `NoteRow.svelte` shows `firstLine(note)` or "Empty note". `sortNotes(notes, 'title')` (A–Z) and `matchesSearch` use the note's lines (`src/lib/dashboard.ts`). `markdownFiles` in `backup.ts` names each file after `firstLine`.
- **Duplicate** (`duplicate()` in the note page) copies kind, content, colour, layer and hideCompleted, not the title.
- **Rows** (`src/lib/editor/RowEditor.svelte`, from line 582): a plain `div` of row `div`s. Each row's text is `role="textbox"` labelled "Task" or "Line"; a checklist row's box is `role="checkbox"` named after the row's text. Hidden (ticked) rows have the `hidden` attribute.
- **Tests:** `NoteMenu.svelte.test.ts`, `NotePane.svelte.test.ts` and `RowEditor` DOM tests exist. `page.svelte.test.ts` fakes the window (`fake.window`). `capabilities.test.ts` fails on a window method that isn't in its table.

## Decisions

Yours, from the questions (2026-12-02):

- **Centred in the header,** between the two button groups. It stays when the buttons fade.
- **Rename with a double-click on the title.**
- **The Dashboard list shows the title** in place of the first line. A–Z sorts by it, and search matches it.
- **The pane can add and rename titles too,** the same way as the note.

Mine, small enough to state rather than ask. Say if you want any of them different.

- **More actions also has "Add title", or "Rename" once there is one.** An untitled note has no title to double-click, and the keyboard can't double-click at all, so the menu is the way in for both. The item sits first among the actions, under the swatches, with the `edit` icon.
- **Editing:** the title spot becomes a text field of the same size and font, on a chip of 8% note ink (the header button's hover). The whole title is selected when it opens.
  - Enter or clicking away saves. Escape cancels.
  - Spaces at either end are dropped, and an empty title removes it.
  - At most 60 characters, the same cap as the Markdown export's file names.
  - After saving or cancelling, focus goes back to the note's text.
- **The title's look:** Parkinsans, the note's own family, 12px, weight 500, in note ink, one line, cut with an ellipsis. It doesn't follow Settings' text size, since the header is a fixed 20px. A new `{typography.note-title}` token in DESIGN.md.
- **The header becomes a three-column grid:** the left group, the title, the right group. The sides share the space evenly, so the title is truly centred until it is too long for that, when it slides towards the narrower side rather than being cut short early.
- **Dragging by the title still works.** The title leaves Tauri's drag region (`data-tauri-drag-region="false"`) and handles its own press: a single press calls `startDragging()`, the second press of a double-click starts editing. That's how Tauri's own drag script tells a double-click apart, so the double-click should reach the page. If it doesn't in the dev build, I'll stop and come back to you.
- **Chunk 5's collapse** was to take a double-click on the header outside the title. At the hand check the owner asked for a double-click to add a title, so the whole header's double-click is the title's now, and chunk 5 needs another way in.
- **The window title:** "{name} - Stucky Notes", where the name is the title, else the first line, else "Empty note". D-44's copy table asks for this form. It's set when the note opens and 300ms after the title or the first line stops changing. The Rust default stays "Note" until the page sets it.
- **One name everywhere.** A new `noteName(note)` in `dashboard.ts` gives the title, or the first line when there's no title. The Dashboard row, A–Z, the window title and the Markdown export's file names all use it.
- **Search** matches the title as well as every line.
- **Duplicate copies the title.** The copy is a copy; you can rename it.
- **Rows as a list:** the rows' container is `role="list"`, named "Tasks" or "Lines", and each row is a `listitem`. A row's text box is named "Task 3 of 8" or "Line 3 of 8", counting only the rows that show, so hidden ticked items don't skew the count. The checkbox keeps its name.

## Architecture

- `src/lib/dashboard.ts`: `noteName(note: Note): string` and `windowTitle(note: Note): string`. `matchesSearch` checks the title; `sortNotes(…, 'title')` sorts by `noteName`.
- `src/lib/ui/NoteTitle.svelte` (new): shows the title, or the text field while editing.
  - Props: `title: string`, `editing: boolean` (bindable), `onrename: (title: string) => void`, `ondone: () => void` (focus goes back to the text), `ondrag?: () => void` (the note window passes `appWindow.startDragging`; the pane passes nothing), `class?: ClassValue`.
  - With `ondrag`: `onmousedown` with `detail === 1` calls it, `detail === 2` starts editing. Without: `ondblclick` starts editing.
  - Renders nothing for an untitled note unless it's editing.
- `src/lib/ui/NoteMenu.svelte`: a new optional prop `title?: { has: boolean; onedit: () => void }`. When given, the first action is "Add title" or "Rename".
- `src/routes/note/[id]/+page.svelte`: the header grid with `NoteTitle`, `NoteMenu`'s `title`, `rename(title)`, the window title effect, and `title` in `duplicate()`.
- `src/lib/ui/NotePane.svelte`: the same header grid with `NoteTitle` (no `ondrag`). `NoteMenu` shows for every note, with `title`. A new prop `onrename: (title: string) => void`.
- `src/routes/+page.svelte`: `rename(title)` for the pane, like `pickColor`.
- `src/lib/ui/NoteRow.svelte`: `noteName` in place of `firstLine`.
- `src/lib/backup.ts`: `fileName` uses `noteName`.
- `src/lib/editor/RowEditor.svelte`: the list roles and row names.
- `src-tauri/capabilities/notes.json`: `core:window:allow-set-title`. `capabilities.test.ts` learns `setTitle`.
- `DESIGN.md`: the header's title, the `note-title` token, the editing field, and the Dashboard row.

## Tasks

- [x] **Names (`dashboard.ts`, `backup.ts`, `NoteRow`).** Failing tests first:
  - `dashboard.test.ts`:
    - `noteName` gives the title, trimmed, when there is one, and the first line otherwise (`''` for an empty note).
    - `windowTitle` gives "Groceries - Stucky Notes" for a titled note, "Milk - Stucky Notes" for an untitled one whose first line is "Milk", and "Empty note - Stucky Notes" for an empty one.
    - `matchesSearch` finds a note by a word that's only in its title.
    - A–Z puts a note titled "Apples" (first line "Zebra") before one whose first line is "Banana".
  - `backup.test.ts`: `markdownFiles` names a titled note's file after its title.
  - `NoteRow.svelte.test.ts`: a titled note's row shows its title, not its first line.
  - Then the code. `bun run test` and check.
- [x] **The title component and the menu item.** Failing Chromium tests first:
  - New `NoteTitle.svelte.test.ts`:
    - It shows the title, and renders nothing for `''` while not editing.
    - Without `ondrag`, a double-click opens a text field holding the title, focused, with all of it selected, and `maxlength` 60.
    - Enter calls `onrename` with the trimmed text, then `ondone`. Clicking away (blur) saves the same way. Escape calls `ondone` but not `onrename`, and the title shows as it was.
    - Clearing the field and pressing Enter calls `onrename('')`.
    - With `ondrag`: a `mousedown` with `detail: 1` calls `ondrag`; one with `detail: 2` opens the field instead.
    - `editing` set from outside (the menu) opens the field for an untitled note, empty.
  - `NoteMenu.svelte.test.ts`: with `title: { has: false, … }` the menu shows "Add title"; with `has: true`, "Rename"; clicking it closes the menu and calls `onedit`. Without the prop, neither shows.
  - Then the components. svelte-autofixer on both.
- [x] **The note window.** Failing tests first:
  - `capabilities.test.ts`: add `setTitle: ['core:window:allow-set-title']` to its window methods. It fails once the page calls `setTitle`, until `notes.json` allows it.
  - `page.svelte.test.ts` (the fake window gains `setTitle`):
    - Opening a note titled "Groceries" sets the window title to "Groceries - Stucky Notes"; an untitled note with "Milk" gets "Milk - Stucky Notes".
    - Duplicate passes the title to `createNote`.
  - Then the page: the header grid, `NoteTitle` with `ondrag={() => void appWindow.startDragging()}`, `rename(title)` (`note.title = title; await persist({ title })`), the menu's `title`, focus back to the text when done, the window-title effect (debounced 300ms, once the note has loaded), and `title` in `duplicate()`.
  - In the dev build, by hand with you: add a title from the menu, rename it by double-clicking it, drag the note by its title, and drag it by the empty parts of the header. A long title cuts off with an ellipsis and stays clear of the buttons.
- [x] **The Dashboard pane.** Failing tests first, in `NotePane.svelte.test.ts`:
  - A titled note's pane shows the title in its header; double-clicking it and typing a new one calls `onrename`.
  - The pane's More actions shows for a text note too, with "Add title".
  - Then `NotePane` and the Dashboard's `rename`. In the browser pane or the dev build: rename in the pane and see the note window's header and the list row follow.
- [x] **Rows as a list (D-44).** Failing tests first, in `RowEditor.svelte.test.ts`:
  - The rows' container is a list named "Tasks" (checklist) or "Lines" (text), with one `listitem` per row.
  - In a three-row checklist, the second row's text box is named "Task 2 of 3". With the first row ticked and hidden, the first shown row is "Task 1 of 2".
  - Then the markup.
- [x] **DESIGN.md.** The Header section gains the title (its place, look, editing, and the double-click), the `note-title` token in the token block and the Hierarchy table, More actions' new item, and the Dashboard row showing the title. Prettier on it.
- [x] **Checks, Win+D, merge.**
  - `bun run check`, lint, `bun run test`, `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test`, and svelte-autofixer on every changed component.
  - **With you, in the dev build:** Narrator (Win+Ctrl+Enter) reads a note's window as "Groceries - Stucky Notes" and a row as "Task 2 of 3". Then the Win+D checklist: steps 1 and 5–8 of audit 03's list, and the Win+D-twice sequence. Plus: rename a desktop note, then Win+D; it stays, with its new title.
  - Then push, CI green, merge into `1.2` locally, push `1.2`.

## Results (2026-12-02)

- Commits on `2b-chunk-2-titles`: the note's name (99b952e), `NoteTitle` (9e0fcd9), the note window (e600989), the pane (94c76c8), rows as a list (26f73f2), DESIGN.md (c36f644), then the hand-check fixes below.
- **Tasks 1–6 went as planned**, with one fix found in testing: clicking away from the title field saves but doesn't call `ondone`, so focus stays where you clicked instead of jumping back to the text.
- **The owner's hand check changed four things:**
  - A double-click anywhere on the header (not only on an existing title) adds or renames the title.
  - The header no longer uses Tauri's drag region. Its move loop started on the press and swallowed the second click, so a double-click never reached the page. `note-header.ts` starts the drag only once the pointer moves 4px (SM_CXDRAG).
  - More actions stops 8px above the window's bottom and scrolls, so a short note doesn't cut it off.
  - The title field is a quiet 16px chip with a faint inset edge, not a marigold ring.
- **Scrollbars:** the menu showed Windows' default scrollbar. DESIGN.md now has a scrollbar rule (`scrollbar-app` or `scrollbar-note` beside every overflow class, never `scrollbar-width` or `scrollbar-color`), and `src/lib/scrollbars.test.ts` checks it. A menu's thumb rests at 25% instead of 45%, and the app scrollbar brightens on hover without widening (owner's calls).
- **Show in Dashboard is gone** from More actions, with its command and the Dashboard's `note:<id>` view: the owner found it served no purpose (DECISIONS.md).
- **Chunk 5's collapse needs its own gesture**, since the header's double-click now opens the title.
- Checks: `bun run check` and lint clean; 334 tests in 31 files; `cargo fmt`, clippy with `-D warnings` and 35 Rust tests pass; svelte-autofixer clean.
- **With the owner in the dev build:** Narrator reads the window as "{title} - Stucky Notes" and a row as "Task 2 of 3". Win+D steps 1 and 5–8, the Win+D-twice sequence, and renaming a desktop note then Win+D all pass.
