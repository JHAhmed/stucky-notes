# 2A chunk 2: editor tests and fixes, implementation plan

> Built step by step in-session, one task at a time. **Draft: three decisions below wait for the owner.**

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

### For the owner

1. **C-19, two leading spaces.** The roadmap says "survive a reload (or are documented)".
   - **a. Escape them (recommended).** When saving, a top-level text row's leading spaces are stored as no-break spaces (U+00A0); loading turns them back into spaces. What you typed is what you get after a restart. The cost: the saved text and the Markdown export contain no-break spaces there. They look like spaces and stay visible in Markdown, where plain leading spaces would be dropped.
   - **b. Indent as you type.** Two spaces at the start of a top-level text row turn it into an indented row at once, as list editors do. It looks the same before and after a reload, but typing spaces can never put spaces at the start of a top-level line.
   - **c. Document it.** No code change. The content-format ticket and the help say two leading spaces mean an indent.
2. **Where the DOM tests run.**
   - **a. Vitest's browser mode in Chromium, through Playwright (recommended).** WebView2 is Chromium, so contenteditable, selection, `beforeinput` and drops behave as they do in the app, and the keys are real key presses. The cost: two dev dependencies (`@vitest/browser-playwright`, `vitest-browser-svelte`), and CI installs Chromium (about a minute, and cached).
   - **b. jsdom.** Lighter, with no browser to install. But jsdom has no editing, so typing, drops and caret movement would all be faked by hand, and C-21 lives exactly there.
3. **Branches, now that pull requests are only for releases.**
   - **a. A `1.2` branch (recommended).** Each chunk branches from `1.2` and merges back into it locally, once its CI run is green. At release time, one pull request takes `1.2` into `main`, and the tag goes on `main`. `main` always matches the latest release, so a 1.1.x fix can still branch from it. Pull request #1 closes, and chunk 1 merges into `1.2` locally.
   - **b. Straight into `main`.** Chunks merge into `main` locally. The release pull request then carries only the version bump and the notes. Pull request #1 merges as it is.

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

- `package.json`: `@vitest/browser-playwright`, `vitest-browser-svelte` and `playwright` as dev dependencies (if 2a).
- `vite.config.ts`: `test.projects`, with `unit` (Node, `src/**/*.test.ts` except `*.svelte.test.ts`) and `browser` (Chromium, `src/**/*.svelte.test.ts`).
- `src/lib/editor/RowEditor.svelte.test.ts`: new.
- `src/lib/rows.ts` and `rows.test.ts`: C-19 (if 1a), C-20, and a helper that parses pasted checklist text.
- `src/lib/editor/RowEditor.svelte`: C-19 (if 1b), C-20 paste, C-21, C-28 row names.
- `src/lib/ui/Dialog.svelte`: C-28.
- `.github/workflows/ci.yml`: install Chromium.
- `docs/wayfinder/tickets/note-content-format.md`: C-19's rule, whichever is picked.

## Tasks

- [ ] The owner's three decisions above.
- [ ] Vitest projects and browser mode. A first test that mounts `RowEditor` and types a word.
- [ ] Tests for today's behaviour (decision 5), all passing.
- [ ] C-20: failing tests (CRLF, `[X]`, a pasted checklist), then the fix.
- [ ] C-21: failing tests (a multi-line drop, an image paste), then the fix.
- [ ] C-19: failing test, then the fix, or the docs (decision 1).
- [ ] C-28: row names and the dialog's labels, checked with the accessibility tree in the dev build.
- [ ] CI installs Chromium; both jobs green.
- [ ] Checks: `bun run check`, lint, `bun run test`, svelte-autofixer on `RowEditor.svelte` and `Dialog.svelte`. In the dev build: type, paste a checklist copied from a Markdown file, drag a line between rows, undo, in a note window and in the Dashboard.

No note-window, layer or focus code changes here, so no Win+D run.
