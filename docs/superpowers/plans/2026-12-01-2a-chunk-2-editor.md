# 2A chunk 2: editor tests and fixes, implementation plan

> Built step by step in-session, one task at a time.

**Goal:** `RowEditor` gets tests that drive it the way a person does, in a real Chromium. With them in place, four small editor bugs get fixed, each with a test that fails first.

**Spec:** [the Phase 2 roadmap](2026-12-01-phase-2-roadmap.md), 2A chunk 2. Backlog rows T-02, C-19, C-20, C-21 and C-28 (its row and dialog parts).

**Not in this chunk:**

- C-18 (IME guard on Enter and Backspace) is a Roadmap row, so it gets no fix and no test here.
- The Segmented control's arrow keys (C-28's third part) go with D-33 in chunk 6.
- Naming the rows' list goes with note titles (2B chunk 2).

## Where things stand (checked 2026-12-01)

- `src/lib/rows.ts` holds the row model as pure functions, with 47 Vitest tests in `rows.test.ts`. `src/lib/editor/RowEditor.svelte` (668 lines) wires it to the DOM: one `contenteditable="plaintext-only"` span per row, `bind:textContent`, and handlers for `keydown`, `paste` and `beforeinput`. There are no DOM tests; Vitest runs in Node only.
- **C-19:** `parseRows` reads any line starting with two spaces as an indented row. A top-level text row typed as `  code()` is saved as `  code()` and comes back as an indented `code()`. The text survives a save: the indented row saves as `  code()` again. Only how it looks changes, after a reload.
- **C-20:**
  - The task pattern `/^( {2})?- \[( |x)\] ?(.*)$/` misses `[X]` and lines ending in `\r`, and `parseRows` splits on `\n` only. (`insertText` already normalises line endings.)
  - Pasting `- [ ] Milk` into a checklist inserts the text as-is, so the row shows `- [ ] Milk` inside its own box and saves as `- [ ] - [ ] Milk`.
- **C-21:**
  - Nothing handles `insertFromDrop`. Chromium inserts dropped text itself, newlines and all, into one span; the row shows several lines until a reload splits it.
  - `onpaste` runs even when the clipboard has no text (an image), so it replaces the selection with nothing.
- **C-28:**
  - Each row is `role="textbox"` with no name. A screen reader says "edit text" for every one.
  - `Dialog.svelte` has an `<h2>` and a `<p>` but no `aria-labelledby` or `aria-describedby`. `LicencesDialog` and `ShortcutsDialog` already name themselves.

## Decisions

### Agreed with the owner (2026-12-01)

1. **C-19: indent as you type.** In a text note, two spaces at the start of a top-level row turn it into an indented row at once, as list editors do: the row moves in and the two spaces go. Pasted lines that start with two spaces do the same. What you see is then what a reload gives back. The cost, accepted: a top-level line in a text note can't start with two spaces. Checklists are unchanged, since their indent lives in the `- [ ]` markup.
   - _Not picked:_ storing leading spaces as no-break spaces, or only documenting the behaviour.
2. **DOM tests in a real Chromium:** Vitest's browser mode through Playwright. WebView2 is Chromium, so contenteditable, selection, `beforeinput` and drops behave as in the app, and key presses are real. Two dev dependencies (`@vitest/browser-playwright`, `vitest-browser-svelte`) plus `playwright`, and CI installs Chromium.
   - _Not picked:_ jsdom, which has no editing, so typing and drops would be faked.
3. **A `1.2` branch.** Pull requests are only for releases (owner, 2026-12-01). Each chunk branches from `1.2` and merges back into it locally once its CI run is green. At release time, one pull request takes `1.2` into `main`, and the tag goes on `main`. `main` always matches the latest release, so a 1.1.x fix can still branch from it. Pull request #1 (chunk 1) is closed; chunk 1 merged into `1.2` locally.

### Already settled by the roadmap and backlog

4. **The test file.** `src/lib/editor/RowEditor.svelte.test.ts` runs in the browser project. Every other `*.test.ts` stays in Node, including `capabilities.test.ts`, which reads files from disk. `vite.config.ts` gets two Vitest projects, `unit` and `browser`, and `bun run test` runs both.
5. **What T-02 covers.** Each with its own test:
   - Enter splits a line, and at the start of a ticked row opens a blank line above.
   - Enter on an empty sub-task outdents it.
   - Backspace in an empty row removes it; at the start of a line it joins the line above; in a sub-task it outdents.
   - Delete at the end of a line joins the next one.
   - Tab and Shift+Tab indent and outdent.
   - Ctrl+X and Ctrl+C with nothing selected cut and copy the whole line.
   - Alt+Up and Alt+Down move a line.
   - Typing changes the row and reports the new content.
   - Ctrl+Z and Ctrl+Y undo and redo, and typed letters group into words.
   - Paste: one line, several lines, an empty clipboard, and a Markdown checklist.
   - Drop: one line, several lines.
   - Ctrl+Enter ticks an item.

   Tauri calls (`openUrl`) are mocked. Each test checks what was saved (the `onchange` content) and where the caret is.

6. **C-20 fix:**
   - `parseRows` turns `\r\n` and `\r` into `\n` first.
   - The task pattern becomes `/^( {2})?- \[([ xX])\] ?(.*)$/`; `x` or `X` means ticked.
   - Pasting into a checklist parses `- [ ]` / `- [x]` lines into rows, keeping their ticks and sub-task indents. Lines without markup become plain items, as now.
   - Pasting into a text note stays literal.
7. **C-21 fix:**
   - `onbeforeinput` takes over `insertFromDrop`: it reads the text from `event.dataTransfer` and the drop point from `event.getTargetRanges()`, and routes them through `split`, like a paste.
   - A drag that moves text from another row still removes it from there with the browser's own `deleteByDrag`, which only changes one row.
   - `onpaste` returns early when the clipboard has no text, so an image paste changes nothing.
8. **C-28 fix:**
   - Rows get `aria-label`: "Task" in a checklist, "Line" in a text note. A specific name ("Task 3 of 7") waits for the named list in 2B.
   - `Dialog.svelte` gets ids on its title and body, with `aria-labelledby` and `aria-describedby`, using `$props.id()` so two dialogs never share an id.
9. **Order:** the test setup first, then the tests for today's behaviour, all passing. Then each fix: a failing test, the fix, the test passing. That way the tests prove themselves before they guard anything.
10. **CI:** `ci.yml`'s Windows job installs Chromium for Playwright before `bun run test`. The macOS job doesn't run Vitest, so it's unchanged.

## Architecture

- `package.json`: `@vitest/browser-playwright`, `vitest-browser-svelte` and `playwright` as dev dependencies.
- `vite.config.ts`: `test.projects`, with `unit` (Node, `src/**/*.test.ts` except `*.svelte.test.ts`) and `browser` (Chromium, `src/**/*.svelte.test.ts`).
- `src/lib/editor/RowEditor.svelte.test.ts`: new.
- `src/lib/rows.ts` and `rows.test.ts`: C-20, a helper that parses pasted checklist text, and C-19's rule as a pure function (a top-level text row starting with two spaces becomes an indented row).
- `src/lib/editor/RowEditor.svelte`: C-19 after typing and pasting (keeping the caret in place), C-20 paste, C-21, C-28 row names.
- `src/lib/ui/Dialog.svelte`: C-28.
- `.github/workflows/ci.yml`: install Chromium.
- `docs/wayfinder/tickets/note-content-format.md`: C-19's rule.

## Tasks

- [x] The owner's three decisions above.
- [x] Vitest projects and browser mode. A first test that mounts `RowEditor` and types a word.
- [x] Tests for today's behaviour (decision 5), all passing.
- [x] C-20: failing tests (CRLF, `[X]`, a pasted checklist), then the fix.
- [x] C-21: failing tests (a multi-line drop, an image paste), then the fix. The drop half was taken out again (see the checks below).
- [x] C-19: failing tests (typing two spaces, pasting an indented line), then the fix, and the rule in the content-format ticket.
- [x] C-28: row names and the dialog's labels, checked with the accessibility tree in the dev build.
- [x] CI installs Chromium; both jobs green.
- [x] Checks: `bun run check`, lint, `bun run test`, svelte-autofixer on `RowEditor.svelte` and `Dialog.svelte`. In the dev build: type, paste a checklist copied from a Markdown file, drag a line between rows, undo, in a note window and in the Dashboard.
  - Done 2026-12-01: check, lint and 227 tests pass; CI run 46630762349 is green on both jobs and ran the browser tests. In a dev note window, two leading spaces indent the line as you type, undo and redo work, and a Markdown checklist pasted from the Windows clipboard (CRLF, `[X]`, a sub-task) becomes items. UI Automation reads the rows as "Task" and "Line" and the confirm dialog as "Empty the Trash?". Chromium's `aria-describedby` shows up as FullDescription, which the .NET UIA library can't read, so the browser test is what covers the description.
  - Dragging text does nothing in the app: Tauri's file-drop handler (on by default) takes every drop on Windows, so the page never gets one. Turning it off made drags work, but the owner discarded the feature (2026-12-01, [decisions](../../../audit/DECISIONS.md)): people type and paste, and it isn't worth a file-drop guard and a Win+D re-check. The drop handling and its two tests came out of `RowEditor`; the image-paste fix stays. The windows are unchanged, so no Win+D run was needed for this chunk.

No note-window, layer or focus code changes here, so no Win+D run.
