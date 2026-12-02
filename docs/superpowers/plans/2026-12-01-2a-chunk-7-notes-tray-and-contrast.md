# 2A chunk 7: Notes, tray and contrast, implementation plan

> Built step by step in-session, one task at a time. Each fix gets a test that fails first, where the code can be tested.

**Goal:** The last of 2A's rough edges, mostly in the note window.

- Every button says what a click does, in the note header and in the tray.
- Keyboard focus is fully visible, and the switch respects reduced motion.
- Windows Contrast themes keep the state you need: which note is selected, which colour, whether a switch is on, where a note ends.
- You can find out a note resizes: a grip in the paper's corner.
- DESIGN.md and the build agree, and the dev design page shows every component.

**Spec:** [the Phase 2 roadmap](2026-12-01-phase-2-roadmap.md), 2A chunk 7. Backlog rows D-34, D-43, D-47, D-48, D-20, D-30, D-49, D-50 and D-45. Their findings are in [audit 01](../../../audit/01-design-and-ux.md). [audit/DECISIONS.md](../../../audit/DECISIONS.md) was read first: D-08 (the 20px header), D-19 (the switch's edge) and "Owner hand edits" constrain this chunk, and nothing in it is a discarded item.

**⚠ A note-window chunk.** The header, the grip and the note's Contrast edge all change the note window, and the grip resizes it. The Win+D checklist runs before merge: steps 1 and 5–8 of [audit 03's list](../../../audit/03-qol-polish-and-roadmap.md#wind-regression-checklist), and the Win+D-twice sequence.

**Not in this chunk:**

- Themed tooltips. D-34 says "later"; native `title` tooltips stay.
- The hotkey recorder's wording from the copy table. Chunk 6 offered it to this chunk. It isn't a chunk 7 row, so it stays out unless you want it.
- A forced-colours pass over everything. Only what D-20 names, plus whatever the Contrast-theme look turns up in this chunk's own changes.

## Where things stand (checked 2026-12-01)

- **D-34, note header labels** (`src/routes/note/[id]/+page.svelte`, `NoteMenu.svelte`, `ColorPicker.svelte`):
  - "More" (line 43 of `NoteMenu`), "Colour" (line 19 of `ColorPicker`), "Hide" (page, line 499).
  - The pin is `label="Keep on top"` with `aria-pressed`, so its tooltip reads "Keep on top" whether or not it is. The Dashboard's layer button already says what a click does ("Keep on top" / "Put on the desktop", DESIGN.md "Layer button").
- **D-43, tray** (`src-tauri/src/tray.rs`, `menu()`): "Dashboard" and "Quit". "New note" already shows its keys after a tab.
- **D-47, focus ring:** the global `:focus-visible` ring has `outline-offset: 2px` (`layout.css`). The header has `px-0.5` and the paper (`article`) is `overflow-hidden`, so the outer buttons' rings are cut off. No other `outline-none` + `focus-visible:outline-*` pair is missing `outline-solid` (searched after chunk 6's row fix).
- **D-48 and the switch** (`src/lib/ui/Switch.svelte`): track and thumb animate for 120ms with no `motion-reduce` rule. DESIGN.md says 150ms.
- **D-20, Contrast themes:** `layout.css` already maps selection and the scrollbars. Still open:
  - The switch thumb is `bg-[#fff]`, so it merges with its track.
  - The swatches (`Swatches.svelte`, and the 12px swatch in `NoteRow.svelte`) are background colours, which Contrast themes replace, so every swatch looks the same.
  - The selected row is `bg-fill` with a `::before` accent bar; both become Canvas.
  - The note's edge is `shadow-note`, which Contrast themes drop.
- **D-30, resizing:** note windows are resizable, but the resize border is the transparent 8px margin around the paper (`MARGIN` in `src-tauri/src/notes.rs`, `p-2` on the page). Nothing visible says so. `capabilities/notes.json` has no `start-resize-dragging`.
- **D-49, drift** (build against DESIGN.md):

  | Item            | DESIGN.md               | Build                   |
  | --------------- | ----------------------- | ----------------------- |
  | Kbd text        | `ink-muted`             | `ink-subtle`            |
  | Kbd size        | 5px radius, 3px 6px pad | 4px radius, 0 4px, 20px |
  | Dialog padding  | 24px                    | `p-5`, 20px             |
  | Switch duration | 150ms                   | 120ms                   |
  | Nav item height | 34px                    | `h-9`, 36px             |
  | Search height   | 34px (`text-input`)     | `h-8`, 32px             |
  | Card header     | "padding: 18px 20px"    | 64px tall, 20px sides   |

- **D-50, DESIGN.md:**
  - The middle dot it bans appears in its own examples: "Exported 12 notes · Show folder" (settings-row), ("Moved to Trash" · Undo) (toast), and the spacing token list.
  - Off-grid sizes: 34px (text-input, nav-item), 18px 20px (content-card), 3px 6px and 5px (kbd).
  - The toast is specced now, so that part is done.
- **D-45, dev design page** (`src/routes/dev/design/+page.svelte`, dev builds only): Colours, Type, Elevation, Buttons, Sort and filter, Icons, Note paper. No switch, slider, segmented, kbd, swatches, dialog, note header, settings row or note row. The Icons section shows `trash`, with no `trash-2` beside it.
- **Tests:**
  - A Chromium test can import `src/routes/layout.css` and get the real Tailwind classes. Checked with a throwaway test: the switch thumb read `0.12s`. Chunk 6's "Tailwind isn't loaded in component tests" holds only for tests that don't import it.
  - `cdp().send('Emulation.setEmulatedMedia', …)` turns on `prefers-reduced-motion: reduce` and `forced-colors: active` in a Chromium test. It switches the media queries only; Chromium doesn't recolour the page the way a real Contrast theme does. So tests check that our rules apply, and the look is checked in a real Contrast theme.
  - `capabilities.test.ts` scans each window's Tauri calls against its capability files. A new window method fails it until the method is in its table with its permission.

## Decisions

Mine, small enough to state rather than ask. Say if you want any of them different.

- **Colour moves into the menu (the owner's call, 2026-12-01).** The header keeps the kind toggle, the pin, "More actions" and "Hide note"; the colour button goes. "More actions" opens with the six swatches in a row at its top under a "Colour" label, then a hairline, then its items. Picking a swatch closes the menu. The Dashboard pane keeps its own colour button; only the note window's header changes.
- **Header labels:** "More actions" and "Hide note". The pin says what a click does, like the Dashboard's layer button: "Keep on top" when the note is on the desktop, "Put on the desktop" when it's on top. `aria-pressed` goes: a button whose name changes with its state shouldn't also be a toggle. One function names it for both places, so they can't drift.
- **Tray:** "Open Dashboard" and "Quit Stucky Notes". "Settings" stays; it's a place you open, and "Open Settings" under "Open Dashboard" reads as a stutter.
- **Focus ring in the header:** `NoteHeaderButton` draws its ring inside itself (`focus-visible:-outline-offset-2`). The 2px ring then sits on the 20px button's edge.
- **The switch:** 150ms, per DESIGN.md. Under reduced motion the thumb jumps but the track's colour still fades: DESIGN.md's motion rule keeps colour changes and drops movement (changed while building).
- **Contrast themes** (Tailwind's `forced-colors:` variant):
  - **Switch:** a `CanvasText` border on the track. When on, the track fills with `Highlight`. The thumb keeps its own colour (`forced-color-adjust-none`) as `ButtonText` when off and `HighlightText` when on, so it shows against either track.
  - **Swatches** (the picker and the Dashboard rows): `forced-color-adjust-none`, so the paper colour shows. The current picker swatch gets a 2px `CanvasText` outline, since its ring is a shadow and Contrast themes drop shadows.
  - **Selected row:** `Highlight` background and `HighlightText` text. The accent bar is hidden there; the row fill says it.
  - **Note window:** a 1px `CanvasText` border on the paper.
- **The grip:**
  - A 16px square in the paper's bottom-right corner, with the `nwse-resize` cursor. A primary-button press starts a native resize (`startResizeDragging('SouthEast')`).
  - It shows `arrow-down-right` (MageIcon, 12px) in note ink at 40%. It fades in and out with the header buttons (pointer over the note, or the note has focus), so a note at rest stays clean.
  - It's for the mouse only, like the window border: `aria-hidden`, not a tab stop. Resizing from the keyboard is out of scope.
  - It sits above the text and the scrollbar's last 16px. A click there resizes instead of placing the caret.
- **Your hand-tuned files** (DECISIONS.md lists `NoteHeaderButton`, `SearchInput`, `Sidebar` and the note page among them) only gain things here: a ring offset, labels, the grip and a Contrast border. Nothing you tuned is resized or moved.
- **D-49, which side moves:** the build moves where the audit said so and the owner hasn't hand-tuned the file. Otherwise the spec follows the build.
  - Build: Kbd text to `ink-muted` (6.57:1 light, 6.75:1 dark, from the audit). Dialog padding to 24px (`p-6`). The switch to 150ms.
  - Spec: nav-item 36px, search (`text-input`) 32px, the card header 64px tall with 20px sides, and kbd at 20px tall with a 4px radius and 4px side padding. All on the 4px grid.
- **D-50:**
  - The middle-dot examples become words: "a result like 'Exported 12 notes', followed by a 'Show folder' link", "the sentence 'Moved to Trash' and an Undo button". The spacing tokens are listed with commas.
  - DESIGN.md says font sizes aren't on the 4px grid; only boxes, gaps and padding are. 22px and 18px are type sizes, so they stay.
- **D-45, the design page:** new sections for the switch (off, on, disabled), the slider, the segmented control, kbd, the swatches, a dialog behind a button, a note header on a 260px paper (every button, both pin states), a settings row and two note rows (one selected), each with its DESIGN.md size printed beside it. A size ruler: 20, 32, 36, 52 and 56px bars, the heights the spec uses. The Icons section shows `trash` and `trash-2` with what each is for.

## Architecture

- `src/lib/notes.ts`: `layerAction(layer: NoteLayer): string`, "Put on the desktop" for `'top'` and "Keep on top" for `'desktop'`. Used by `NoteRow.svelte` and the note page.
- `src/lib/ui/NoteMenu.svelte`: a new optional prop `color?: { value: NoteColor; onpick: (color: NoteColor) => void }`. When given, the menu opens with `Swatches` under a "Colour" label and a hairline. `ColorPicker.svelte` stays for the Dashboard pane.
- `src/lib/ui/ResizeGrip.svelte`: new. Props `{ onresize: () => void; class?: string }`. Calls `onresize` on a primary-button `pointerdown` and prevents its default.
- `src/routes/note/[id]/+page.svelte`: the header labels, the grip (positioned in the `article`, which becomes `relative`), and `forced-colors:border forced-colors:border-[CanvasText]` on the paper. It owns the Tauri call: `onresize={() => void appWindow.startResizeDragging('SouthEast')}`.
- `src-tauri/capabilities/notes.json`: `core:window:allow-start-resize-dragging`. `capabilities.test.ts` learns `startResizeDragging`.
- `src/lib/ui/NoteHeaderButton.svelte`, `Switch.svelte`, `Swatches.svelte`, `NoteRow.svelte`, `Kbd.svelte`, `Dialog.svelte`: class changes only.
- `src-tauri/src/tray.rs`: two strings.
- `src/routes/dev/design/+page.svelte`: the new sections.
- `DESIGN.md`: the labels, the grip, the switch's Contrast and motion rules, the Contrast section's list, D-49 and D-50.

## Tasks

- [x] **Labels (D-34, D-43).** Failing tests first:
  - In `notes.test.ts`: `layerAction('top')` is "Put on the desktop", `layerAction('desktop')` is "Keep on top".
  - New `NoteMenu.svelte.test.ts`: the button's name is "More actions". With a `color` prop, the open menu shows the six swatches with the current one pressed; clicking another calls `onpick` with it and closes the menu. Without the prop, no swatches.
  - Then the components, the note page (the colour button goes and the menu gets `color`, the pin uses `layerAction`, `aria-pressed` goes, "Hide note"), `NoteRow.svelte` uses `layerAction`, the tray strings, DESIGN.md's Header section, and a row in audit/DECISIONS.md for the colour move. `cargo test` and clippy for the tray.
- [x] **Focus ring, motion and drift (D-47, D-48, D-49 build side).** Failing Chromium tests first, each importing `src/routes/layout.css`:
  - New `NoteHeaderButton.svelte.test.ts`: after a keyboard focus (`userEvent.tab()`), the button's `outline-offset` is `-2px`.
  - New `Switch.svelte.test.ts`: the thumb's `transition-duration` is `0.15s`; with `prefers-reduced-motion: reduce` emulated, the thumb's and the track's are `0s`. Reset the emulation in `afterEach` (`features: []`).
  - New `Kbd.svelte.test.ts`: the key's colour is `--ink-muted`'s value.
  - `Dialog.svelte.test.ts`: the dialog's padding is 24px.
  - Then the classes. In the dev build: Tab into a note's header with the keyboard and zoom on the hide button and the kind toggle; the whole ring shows.
- [x] **Contrast themes (D-20).** Failing Chromium tests first, with `forced-colors: active` emulated (and reset after):
  - `Switch.svelte.test.ts`: the track's `border-color` is the system `CanvasText`, and on, its background is `Highlight`. The thumb's `forced-color-adjust` is `none`.
  - New `Swatches.svelte.test.ts`: each swatch's `forced-color-adjust` is `none`; the current one has a 2px solid outline.
  - In `NoteRow` (new `NoteRow.svelte.test.ts`): selected, the row's background is `Highlight`; not selected, it isn't. The swatch's `forced-color-adjust` is `none`.
  - Compare against the browser's own value for a system colour (read `getComputedStyle` of a probe element styled `color: CanvasText`), not a hard-coded RGB, since the emulation doesn't change the palette.
  - Then the classes, and the note paper's border. Then a real Contrast theme: the owner turns on Night sky, then Desert (Settings, Accessibility, Contrast themes), and we look at the Dashboard (selected row, swatches), Settings (switches on and off, the colour picker) and a note (its edge, the header, the grip). Screenshots of each.
- [x] **The grip (D-30).** Failing tests first:
  - `capabilities.test.ts`: add `startResizeDragging: ['core:window:allow-start-resize-dragging']` to its window methods, then call it from the note page. The test fails until `notes.json` allows it.
  - New `ResizeGrip.svelte.test.ts`: a primary-button `pointerdown` calls `onresize` once; a right-button one doesn't. It's `aria-hidden` and not focusable.
  - Then the component, the page wiring and DESIGN.md. In the dev build: the grip shows on hover at 40%, the cursor changes over it, dragging resizes down to the minimum size, and a click in the text just above it still places the caret.
- [x] **DESIGN.md and the design page (D-49 spec side, D-50, D-45).**
  - DESIGN.md: the sizes in the token block and the component list, the three middle-dot examples, and the grid sentence. Prettier on it.
  - The design page sections. Then open `http://localhost:1420/dev/design` in the browser pane, in light and dark, and screenshot it.
- [ ] **Checks, Win+D, merge.**
  - `bun run check`, lint, `bun run test`, `cargo fmt --check`, `cargo clippy --all-targets -D warnings`, `cargo test`, and svelte-autofixer on every changed component.
  - The tray menu, with the owner: right-click the icon and read the two new labels.
  - **Win+D, with the owner:** steps 1 and 5–8 of audit 03's list, and the Win+D-twice sequence, on the dev build. Plus one grip check: resize a note that's on the desktop, then Win+D; it stays, at its new size.
  - Then push, CI green, merge into `1.2` locally, push `1.2`.

## Results (2026-12-02, before the owner checks)

- Commits on `2a-chunk-7-notes-tray-contrast`: labels and the colour move (36f9eaa), a page-test fix (5909936), the focus ring, motion and drift (a03adbc), Contrast themes (26c22eb), the grip (5846655), and DESIGN.md with the design page (4a96cc4).
- Checks: `bun run check` and lint clean; 295 tests in 29 files; `cargo fmt --check`, clippy with `-D warnings` and 35 Rust tests pass. svelte-autofixer is clean on every changed component.
- **Missed in task 1:** the note page test mocked `#lib/notes.ts` without `layerAction`. Its tests still passed, but Vitest reported 15 unhandled errors that I didn't see until task 2's full run. The mock now spreads the real module, like the `note-window` one.
- **Switch, reduced motion:** the plan said neither part animates. DESIGN.md says keep colour changes and drop movement, so the track still fades and only the thumb jumps. Tested both ways.
- **Contrast emulation:** Chromium's `forced-colors` emulation really forces colours (the switch's border went to CanvasText before any change), so the tests behave like a Contrast theme, just with Chromium's palette. `src/lib/ui/media.testing.ts` holds the emulate and system-colour helpers.
- **One addition to the plan:** `forced-color-adjust: none` on the swatches also leaves their focus ring unforced, so it would have stayed marigold. A focused swatch gets a `Highlight` ring in a Contrast theme, with a test that fails without it.
- **The design page:** new Controls, Rows, Note header, Sizes and named Icons sections. Measured in the browser: switch 36 by 20, kbd 20 tall with 4px radius and padding, note rows 52, the settings row 61 (its description line), header 20, paper 260, dialog padding 24. Screenshots in light and dark. The Buttons section's "Delete forever" now uses `trash-2`, as DESIGN.md says.
- **Checked in the dev build:** the header focus ring sits inside the kind toggle and Hide note, uncut by the paper's edge.
- **Still to do, with the owner:** a real Contrast theme (Night sky, then Desert) on the Dashboard, Settings and a note; the grip by hand (shows on hover, cursor, resize to the minimum, a click just above it places the caret); the tray labels; Win+D steps 1 and 5 to 8, Win+D twice, and resize-then-Win+D. Then push, CI, merge into `1.2`.

## Owner checks (2026-12-02)

- CI passed on 8646039.
- The owner ran the hands-on list in the dev build: Contrast themes, the grip, the tray labels and Win+D. All passed.
- The owner added the missing full stop after "licences" in Settings, About.
