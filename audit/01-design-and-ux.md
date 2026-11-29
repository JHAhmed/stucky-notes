# Design, UI/UX and interaction audit (pre-1.0)

Audited against [DESIGN.md](../DESIGN.md) at `96970f6` (Version 1.0.0). Evidence comes from the screenshots in [screenshots/](screenshots/) and from reading every UI file. I did not launch the app, so anything marked "from code" needs a quick check in the running build. Contrast ratios were computed with the WCAG 2.x formula from the token values in [tokens.css](../src/lib/styles/tokens.css). Where a token has alpha, it was composited over the real background.

Implementation detail for the three THOUGHTS.md items is in [04-thoughts-open-active.md](04-thoughts-open-active.md). Section 3 here covers the design side only and lists where I disagree with it. Code bugs are in [02-code-and-bugs.md](02-code-and-bugs.md). This file mentions a bug only when it shows in the UI.

Severity scale:

- **Blocker**: stops the release.
- **High**: breaks the first run, hits most people, or blocks a task for keyboard or low-vision users.
- **Medium**: a visible problem in a common flow.
- **Low**: polish that people will notice.
- **Nit**: a detail or a drift from the spec.

---

## 1. Summary

### Verdict

Ship after the "Fix before 1.0" list. No blockers.

The visual language is coherent and follows DESIGN.md closely. The tokens match the spec in both themes, the type is right, and the component vocabulary is consistent. The native `<dialog>` and popover give solid keyboard basics.

Three things hold it back:

1. **Spacing.** One root CSS setting shrinks every box, gap and icon to 81% of the spec, while text stays full size. That is why the app feels cramped and why the note header buttons are 14.6px (D-01). It is a one-line fix plus a visual pass.
2. **The first run doesn't land.** The sample note is cut off with no sign that it scrolls (D-02). The only route back to the Dashboard it mentions is a tray icon that Windows 11 hides by default (D-03).
3. **The editor has keyboard and safety gaps.** There is no key to tick an item, Tab traps focus inside the note (D-06), and clicking blank paper doesn't place the caret (D-04). Move to Trash has no undo (D-09).

Findings that change note windows need the Win+D check re-run after they land, because Win+D shipped in 1.0 and must keep working. Those findings are D-02 (window size), D-08 (header height), D-24 (close handling), D-30 (resize zone) and D-44 (window title).

Counts:

| Blocker | High | Medium | Low | Nit | Total |
| ------- | ---- | ------ | --- | --- | ----- |
| 0       | 6    | 18     | 21  | 5   | 50    |

### Fix before 1.0

Effort is a rough guess: S is under an hour, M is up to half a day.

| ID   | What                                                                         | Effort                |
| ---- | ---------------------------------------------------------------------------- | --------------------- |
| D-01 | Set `--spacing: 4px` so boxes match the spec.                                | S, plus a visual pass |
| D-15 | Let the Dashboard header shrink. D-01 makes it overflow at the default size. | S                     |
| D-02 | Open the sample note taller and cut its copy to six items.                   | S                     |
| D-07 | Make the note header strip and scrollbar thumb visible.                      | S                     |
| D-03 | Fix the welcome copy and add an "Open Dashboard" route.                      | S                     |
| D-04 | Clicking blank paper puts the caret in the note.                             | S                     |
| D-05 | New dark papers and swatch rings.                                            | S                     |
| D-06 | Ctrl+Enter ticks, Escape leaves the editor.                                  | M                     |
| D-08 | 24px note header with 24px targets.                                          | M                     |
| D-09 | Undo for Move to Trash.                                                      | M                     |
| D-10 | Themed text selection.                                                       | S                     |
| D-11 | Settings and list scrollbars (owner item).                                   | S                     |
| D-12 | Shortcuts view (owner item).                                                 | M                     |
| D-25 | Alt+Up/Down (owner item).                                                    | M                     |
| D-13 | Version and About.                                                           | S                     |
| D-14 | No empty-state or white flash on open.                                       | M                     |
| D-26 | Welcome window caption buttons, focus and layout.                            | S                     |

If something has to slip, slip D-13, D-14 and D-08 first.

### Soon after 1.0

These are mostly contrast, keyboard and polish.

- **Contrast and tokens:** D-17, D-18, D-19, D-28.
- **Forced colours:** D-20.
- **Visible behaviour:** D-21, D-16, D-22, D-23, D-24, D-27.
- **Keyboard and focus:** D-33, D-39.
- **Note window:** D-30, D-29, D-34.
- **Dashboard rows:** D-35, D-36.
- **Settings and tray:** D-40, D-41, D-43.

### Later

- RTL (D-37).
- Text scaling and zoom (D-38).
- The Settings column jump (D-31).
- The Trash pane (D-42).
- Screen reader names (D-44).
- The design showcase (D-45).
- Not in the findings: a virtualised list with arrow-key navigation, drag to reorder, auto-ticking the sample note's tasks as people do them, a way to bring the welcome note back, and themed tooltips.

### What works well

- **Tokens:** they mirror DESIGN.md in both themes, including the `[data-theme]` and media-query split. The theme is applied before paint.
- **Focus:** a global `:focus-visible` ring that passes 3:1 on every surface, paper included.
- **Native dialog and popover:** focus trap, Escape, light dismiss and the scrim come free. Popovers drop their movement under reduced motion.
- **Labels:** icon buttons carry `aria-label` and a matching `title`.
- **Hotkey recorder:** it has `aria-live` and handles AltGr.
- **Detail:** times use `tabular-nums`, empty states follow the spec's one-sentence pattern, and the title bar is tinted to the canvas.
- **Win+D:** the work is careful and sits behind a setting.

Everything on the brief's "noticed" list holds up and is covered by a finding below. One holds only in part: Settings sitting on the canvas rather than in a card is what DESIGN.md asks for ([DESIGN.md:516](../DESIGN.md:516)), so keep the canvas and fix the jump (D-31) and the scrollbar (D-11).

---

## 2. Findings

### D-01 The spacing scale renders at 81% of the spec

- **Severity:** High. **Area:** System-wide.
- **Evidence:** [layout.css:223](../src/routes/layout.css:223) sets `html { font-size: 13px }`. Tailwind 4 defines `--spacing: 0.25rem` (`node_modules/tailwindcss/theme.css:325`). Measured in [02](screenshots/02-sample-note-hover-dark.jpg), [05](screenshots/05-dashboard-dark.jpg) and [06](screenshots/06-dashboard-pane-dark.jpg).
- **Problem:** Every spacing utility is a multiple of `0.25rem`, so one unit is 3.25px instead of 4px. The type tokens are in px, so text renders at the right size while every box, gap and icon renders at 81.25%:

| Element               | Class                   | Spec (px)         | Renders (px)  |
| --------------------- | ----------------------- | ----------------- | ------------- |
| Note header           | `h-5.5`                 | 22                | 17.9          |
| Header button / icon  | `size-4.5` / `size-3.5` | 18 / 14           | 14.6 / 11.4   |
| Note margin           | `p-2`                   | 8 (Rust `MARGIN`) | 6.5           |
| Note row              | `h-13`                  | 52                | 42.25         |
| Row swatch            | `size-3`                | 12                | 9.75          |
| Note pane             | `w-80`                  | 320               | 260           |
| Sidebar               | `w-52`                  | 208               | 169           |
| Nav item              | `h-9`                   | 34 (spec) / 36    | 29.25         |
| Button / large button | `h-8` / `h-10`          | 32 / 40           | 26 / 32.5     |
| Icon button           | `size-7`                | 28                | 22.75         |
| Settings row          | `min-h-14`              | 56                | 45.5          |
| Settings column       | `max-w-140`             | 560               | 455           |
| Checkbox              | `size-4`                | 16                | 13            |
| Picker swatch         | `size-5`                | 20                | 16.25         |
| Switch                | `h-5 w-9`               | 20 × 36           | 16.25 × 29.25 |
| Dialog                | `w-96 p-5`              | 384, padding 24   | 312, 16.25    |
| Gutters               | `mr-3 mb-3 pt-3`        | 12                | 9.75          |

This is the root of most "feels cramped" or "too small" reactions. The header buttons, checkboxes and slider are small enough to miss. The note margin is also smaller than the 8px the Rust side uses for placement.

- **Fix:** In the `@theme inline` block of [layout.css](../src/routes/layout.css), add `--spacing: 4px;`. Leave the 13px root alone. Then:
  - Grep for arbitrary `rem` values (`w-[28rem]` and similar), because they still follow the 13px root.
  - Do one visual pass against the DESIGN.md numbers, not against today's look. Some classes may have been picked by eye at the shrunken scale.
  - Expect D-15 to show up at once.
  - DESIGN.md is right here. The build changes.

### D-02 The sample note is cut off, with no sign that it scrolls

- **Severity:** High. **Area:** Welcome and Note window.
- **Evidence:** [01](screenshots/01-welcome-and-sample-note-dark.jpg), [02](screenshots/02-sample-note-hover-dark.jpg). [welcome.ts:5](../src/lib/welcome.ts:5) builds eight rows. [placement.ts:12](../src/lib/placement.ts:12) sets `NEW_WINDOW = 260 + 2*MARGIN`, and `besideRect` at [placement.ts:111](../src/lib/placement.ts:111) uses a square.
- **Problem:** The sample note needs about 349px of paper: roughly 13 wrapped lines at 21px, plus row gaps and padding. It opens with 260px. The last items fall below the fold, and the resting scrollbar thumb is 1.1:1 (D-07), so nothing says there is more. The hidden items are the ones that explain the Dashboard.
- **Fix:**
  - Give `besideRect` a height and open the sample note at 260 × 360 paper (a 276 × 376 window). The welcome window (440) plus the 16px gap plus 276 still fits a 1366 × 768 screen.
  - Cut the copy to six items (section 5), so it fits even at Large text.
  - Re-check Win+D after the size change.

### D-03 After the first run, the Dashboard is hard to find

- **Severity:** High. **Area:** Welcome and Tray.
- **Evidence:** [00](screenshots/00-first-run-full-screen-dark.jpg), [01](screenshots/01-welcome-and-sample-note-dark.jpg). The welcome copy is at [welcome/+page.svelte:83-90](../src/routes/welcome/+page.svelte:83). The sample note's last item is at [welcome.ts:14](../src/lib/welcome.ts:14). "Get started" calls `destroy()` at [welcome/+page.svelte:102](../src/routes/welcome/+page.svelte:102).
- **Problem:** Both the welcome window and the sample note say "click the tray icon". Windows 11 puts a new app's tray icon in the hidden-icons overflow, so people look for an icon they can't see. "Get started" closes the welcome window and leaves only the sample note, which has no route to the Dashboard either: its "…" menu holds one item (D-29). Launching the app again from Start does open the Dashboard, through the single-instance plugin, but nothing tells people that.
- **Fix:**
  - **Copy:** name routes that work: "open Stucky Notes from the Start menu, or click its icon in the taskbar's hidden icons" (section 5).
  - **Welcome window:** add a secondary "Open Dashboard" button next to "Get started" (D-26 for the layout). "Get started" should focus the sample note, so the first keystroke lands in it.
  - **Note menu:** add "Show in Dashboard" to the "…" menu (D-29).

### D-04 Clicking blank paper doesn't place the caret

- **Severity:** High. **Area:** Editor.
- **Evidence:** The scroller is at [note/\[id\]/+page.svelte:310](../src/routes/note/[id]/+page.svelte:310). Each row is its own `contenteditable` span at [RowEditor.svelte:252-271](../src/lib/editor/RowEditor.svelte:252). There is no pointer handler on the scroller. Confirmed in the running app by the coordinator: a click on the blank paper below a text note's last line focuses the window (the header appears), but no row gets the caret, and typed characters go nowhere.
- **Problem:** Only the text spans are editable. The paper below the last row, which is most of an empty note, does nothing when clicked. So does the space to the right of a short line. Clicking blank paper is the most natural way to start typing on a sticky note.
- **Fix:**
  - On `pointerdown` on the scroller itself (not a row or a checkbox), focus the row nearest the pointer's y. Below the last row, focus the last row and put the caret at its end.
  - Make each row span fill its line (`flex-1`, block), so the whole width of a line is a target.

### D-05 Dark papers and their swatches are hard to tell apart

- **Severity:** High. **Area:** Note window and Dashboard.
- **Evidence:** [tokens.css:90-95](../src/lib/styles/tokens.css:90) and [tokens.css:132-137](../src/lib/styles/tokens.css:132). Screenshots [03](screenshots/03-note-colour-picker-dark.jpg), [05](screenshots/05-dashboard-dark.jpg), [06](screenshots/06-dashboard-pane-dark.jpg). The swatches are at [Swatches.svelte:22-23](../src/lib/ui/Swatches.svelte:22).
- **Problem:** Measured as OKLab ΔE × 100:
  - The dark papers cluster: sky and lilac 4.6, pink and lilac 4.7, mint and sky 5.1, pink and peach 5.7, mean 8.2.
  - The swatches stand out poorly from the surface: dark 1.24 to 1.69:1 (sky 1.34), light 1.21 to 1.39:1 (mint 1.21). The hairline ring adds little at 1.45:1.
  - In the list, colour is the only thing that tells notes apart, and the row swatch is 9.75px today.

  People who colour-code their notes can't read the code in dark mode.

- **Fix:** Change DESIGN.md, then the tokens.

| Paper  | Now     | Proposed                                                    | Ink contrast          |
| ------ | ------- | ----------------------------------------------------------- | --------------------- |
| Yellow | #4b3b10 | keep                                                        | 9.2                   |
| Mint   | #183528 | #15482f (darken a little, to OKLCH L ≈ 0.355, to clear 9:1) | 8.91 before the nudge |
| Sky    | #16303f | #10425d                                                     | 9+                    |
| Pink   | #3d1f30 | #59273f                                                     | 9+                    |
| Lilac  | #29243f | #3c3160                                                     | 9+                    |
| Peach  | #3d2818 | #5f2c1a                                                     | 9+                    |

- With these, the smallest gap is ΔE 6.0 and the mean is 10.9. Ink contrast stays between 8.9 and 10:1, and ink at 72% (D-18) gives 5.46 to 5.97:1.
- Swatch rings: in dark mode, ring each swatch in its light paper colour (13.3 to 15.2:1 on the surface). In light mode, ring it in the Tailwind 400 shade of its hue (#fbbf24, #4ade80, #38bdf8, #f472b6, #a78bfa, #fb923c; 1.67 to 2.72:1 on white). Keep the 1.5px note-ink ring for the selected swatch.

### D-06 The keyboard can't tick tasks, and Tab traps focus

- **Severity:** High. **Area:** Editor.
- **Evidence:** Tab always calls `preventDefault` at [RowEditor.svelte:116-118](../src/lib/editor/RowEditor.svelte:116). The checkbox buttons are at [RowEditor.svelte:229-241](../src/lib/editor/RowEditor.svelte:229). There is no Escape or Ctrl+Enter branch in `onkeydown` ([RowEditor.svelte:97-137](../src/lib/editor/RowEditor.svelte:97)). WCAG 2.1.1 and 2.1.2.
- **Problem:** Inside a note, Tab indents and Shift+Tab outdents, so focus never leaves the text. A keyboard user can't reach the checkboxes or the header (colour, pin, menu, hide), and no key ticks an item. That is a keyboard trap in every note.
- **Fix:**
  - **Ctrl+Enter** ticks or unticks the current item. 04 and the competitor research agree on this key.
  - **Escape** moves focus from the text to the header's first button. The header shows on `focus-within`, so it appears. Escape in the header returns to the row you left.
  - Give the checkbox buttons `tabindex="-1"`. They stay clickable, and the keyboard path is Ctrl+Enter.
  - Keep Tab for indenting. It is the convention, and the shortcuts sheet will say how to get out.

### D-07 The note header strip and scrollbar are almost invisible

- **Severity:** Medium. **Area:** Note window.
- **Evidence:** `--note-header` at [tokens.css:45](../src/lib/styles/tokens.css:45) (5% black), [tokens.css:98](../src/lib/styles/tokens.css:98) and [tokens.css:140](../src/lib/styles/tokens.css:140) (16% black in dark). `scrollbar-note` at [layout.css:77-95](../src/routes/layout.css:77). Spec at [DESIGN.md:650](../DESIGN.md:650). Screenshots [02](screenshots/02-sample-note-hover-dark.jpg), [18](screenshots/18-note-checklist-hover-light.jpg), [19](screenshots/19-note-text-light.jpg).
- **Problem:**
  - The header wash is 1.11 to 1.12:1 against the paper in light and 1.08 to 1.16:1 in dark. Black at 16% on an already dark paper hardly registers. DESIGN.md says the wash "marks it as the header even while its buttons are hidden", and at these values it doesn't. The strip is the only drag handle on a frameless window.
  - The scrollbar thumb at rest uses the same wash (1.08 to 1.16:1), and only 1.46 to 1.80:1 on hover. Overflow is invisible (D-02).
- **Fix:**
  - **Header wash:** light `rgba(0,0,0,.08)` (1.19:1) or `.10` (1.25:1). Dark: switch to a white wash, `rgba(255,255,255,.06)` (1.19 to 1.20:1) or `.08` (1.27:1).
  - **Thumb at rest:** `color-mix(in srgb, var(--note-ink) 30%, transparent)` (1.79 to 1.83:1 light, 2.23 to 2.44:1 dark). Keep the hover step.
  - **Overflow cue:** when the body can scroll, add a 16px fade at its bottom edge, using a mask or a scroll-state container query.
  - Update DESIGN.md: the `note-header` tokens and the scrollbar line.

### D-08 The note header targets are small

- **Severity:** Medium. **Area:** Note window.
- **Evidence:** `size-4.5` and `text-note-ink/55` at [NoteHeaderButton.svelte:21](../src/lib/ui/NoteHeaderButton.svelte:21). The header is at [note/\[id\]/+page.svelte:276-278](../src/routes/note/[id]/+page.svelte:276). Spec at [DESIGN.md:320-329](../DESIGN.md:320). Screenshots [02](screenshots/02-sample-note-hover-dark.jpg), [18](screenshots/18-note-checklist-hover-light.jpg).
- **Problem:** Even after D-01, five 18px buttons with 14px icons sit in a 22px strip, side by side. That fails WCAG 2.5.8 (24 × 24, or 24px apart centre to centre). Hide (×) sits right next to the menu, which holds Move to Trash. Icons at 55% ink are 3.12 to 3.27:1 on the light header, which only just passes 3:1.
- **Fix:** Change the spec (header 22 to 24px, button 18 to 24px), then the build:
  - 24 × 24 hit areas with 16px icons and a 20px hover chip.
  - Icon ink at 65%.
  - Move `HEADER` in [placement.ts](../src/lib/placement.ts) with it.
  - Moving the kind toggle into the menu (D-22) frees room.
  - Re-check Win+D and the drag region afterwards.

### D-09 Move to Trash has no undo or feedback

- **Severity:** Medium. **Area:** Note window and Dashboard.
- **Evidence:** The note window is destroyed straight away at [note/\[id\]/+page.svelte:252-259](../src/routes/note/[id]/+page.svelte:252). The menu item is at [NoteMenu.svelte:29](../src/lib/ui/NoteMenu.svelte:29). DESIGN.md lists toasts as not designed ([DESIGN.md:739](../DESIGN.md:739)).
- **Problem:** From a note, Move to Trash makes the window vanish with no word about where it went. From the Dashboard, the row simply disappears. Getting a note back works only if you know to look in the Trash.
- **Fix:**
  - **Dashboard:** a toast, "Moved to Trash", with an Undo button. It stays 5s and pauses on hover or focus. Ctrl+Z triggers Undo while it is showing. Announce it in a polite live region.
  - **Note window:** swap the note's content for an in-place "Moved to Trash. Undo" state for 4 to 5s, then destroy the window. This adds no new window.
  - **DESIGN.md:** design the toast: a raised surface at the bottom centre of the content card, 160ms in and 100ms out like popovers, fade only under reduced motion.

### D-10 Text selection is the browser's default blue

- **Severity:** Medium. **Area:** System-wide.
- **Evidence:** There is no `::selection` rule in [layout.css](../src/routes/layout.css). See [09](screenshots/09-editor-ctrl-a-selects-one-line.jpg).
- **Problem:** Saturated system blue on yellow, pink or peach paper looks like another app's UI, and it is heavy on the dark papers.
- **Fix:**
  - **Chrome:** `::selection { background: color-mix(in srgb, var(--accent) 35%, transparent) }`. Ink on it is 15.6:1 in light. Use 30% in dark (8.0:1).
  - **Notes:** note ink at 18% in light (7.9 to 8.9:1) and 22% in dark (5.1 to 6.6:1).
  - Leave the system Highlight in forced colours.
  - Add both to DESIGN.md.

### D-11 Settings and the note list use the default Windows scrollbar (owner item)

- **Severity:** Medium. **Area:** Settings and Dashboard.
- **Evidence:** [SettingsView.svelte:84](../src/lib/ui/SettingsView.svelte:84), [routes/+page.svelte:301](../src/routes/+page.svelte:301). Screenshots [12](screenshots/12-settings-dark-top.jpg), [14](screenshots/14-settings-light.jpg).
- **Problem:** A grey Windows scrollbar with arrow buttons, in a window otherwise built from soft tokens. The note list will show it as soon as it has more notes than fit.
- **Fix:** See section 3.3. The utility shape matches 04, but I propose a different thumb colour.

### D-12 There is no shortcuts view (owner item)

- **Severity:** Medium. **Area:** Settings.
- **Evidence:** [SettingsView.svelte:127-140](../src/lib/ui/SettingsView.svelte:127) and THOUGHTS.md.
- **Problem:** Several useful keys can't be discovered: Ctrl+X with nothing selected cuts the line, Ctrl+click opens a link, Tab makes a sub-task, Backspace joins lines.
- **Fix:** See section 3.2.

### D-13 There is no version or About

- **Severity:** Medium. **Area:** Settings.
- **Evidence:** The Settings groups are Appearance, New notes, General and Backup ([DESIGN.md:516](../DESIGN.md:516)). The version shows only in the tray's "Restart to update to X" ([tray.rs:61](../src-tauri/src/tray.rs:61)).
- **Problem:** Nobody can see which version they run, confirm that an update landed, read what changed, or find where to report a problem. That matters for an app that updates itself.
- **Fix:** Add an About group at the bottom of Settings:
  - "Stucky Notes 1.0.0", read with `getVersion()`.
  - An update line: "Up to date", or "Version X is ready" with a Restart button.
  - Links: What's new, Report a problem, Licences.
  - Add the group to DESIGN.md.

### D-14 The Dashboard flashes on open

- **Severity:** Medium. **Area:** Dashboard.
- **Evidence:** `notes = []` until the async load in `onMount` ([routes/+page.svelte:231-255](../src/routes/+page.svelte:231)). The empty state is at [routes/+page.svelte:316-327](../src/routes/+page.svelte:316). The window is shown before the page loads (`present()` in [app_windows.rs](../src-tauri/src/app_windows.rs)).
- **Problem:**
  - On every open, the Dashboard can show "Press Ctrl Alt N to make your first note" for a moment before the list arrives. To someone with 40 notes that looks like data loss.
  - Settings opened from the tray shows Notes first and then jumps, because `takeView` is async.
  - In dark mode the window can paint white before the page loads.
- **Fix:**
  - Add a `loaded` flag. Show nothing for the first 150ms, then three skeleton rows in `fill` until the data arrives. Never show the empty state before the first load has resolved.
  - Resolve the requested view before showing the window, or pass it in the URL.
  - Set the window's `background_color` to the theme's canvas.
  - Optional: hide the Dashboard on close instead of destroying it, so reopening is instant.

### D-15 The Dashboard header overflows when the card narrows

- **Severity:** Medium. **Area:** Dashboard. Companion to D-01.
- **Evidence:** The header is at [routes/+page.svelte:278-299](../src/routes/+page.svelte:278). The search field is fixed at `w-56` ([SearchInput.svelte:11](../src/lib/ui/SearchInput.svelte:11)).
- **Problem:**
  - **After D-01:** the header needs about 504px: padding 40, title 50, gap 16, search 224, gap 8, segmented control about 166. At the default 1040px width with the pane open, the card is 1040 − 208 − 12 − 12 − 320 = 488px, so the header overflows by about 16px.
  - **Today:** it already overflows at the 720px minimum with the pane open (card about 395px, header about 434px). The Trash view adds the Empty Trash button.
- **Fix:**
  - Make the search field flexible: `flex-1 min-w-32 max-w-56`.
  - Below a card width of about 520px, collapse search to an icon button that expands on click.
  - Never truncate the title.
  - Test at 720 × 480 with the pane open, in Notes and in Trash.

### D-16 The list reorders, and times change, when nothing was edited

- **Severity:** Medium. **Area:** Dashboard.
- **Evidence:**
  - Every update sets `updated_at` ([notes.ts:155](../src/lib/notes.ts:155)), and the list sorts by it ([notes.ts:164](../src/lib/notes.ts:164)).
  - `toggleVisible` reloads the list ([routes/+page.svelte:178-184](../src/routes/+page.svelte:178)).
- **Problem:** Clicking the eye to hide a note jumps that row to the top, under the pointer, so a second click lands on a different note. Moving, hiding or recolouring a note changes its time even though nobody edited it. The time column claims "last edited" but means "last touched".
- **Fix:**
  - Keep an `edited_at` for content changes only, and sort and show that.
  - At minimum, update the row in place during a session and re-sort only on the next open.

### D-17 Hidden rows fail contrast

- **Severity:** Medium. **Area:** Dashboard.
- **Evidence:** `opacity-45` at [NoteRow.svelte:44](../src/lib/ui/NoteRow.svelte:44). Spec at [DESIGN.md:596](../DESIGN.md:596).
- **Problem:** Hidden rows measure 3.03:1 (light) and 4.14:1 (dark) on the surface, and 2.94:1 and 4.09:1 on a hovered row. Hidden notes are still notes that people search for and read.
- **Fix:** Use 65% in light (5.88:1 on the surface, 5.51:1 on fill) and 60% in dark (6.44:1, 6.23:1). The `eye-off` action already marks the state, so the dimming only needs to hint. Change the 45% in DESIGN.md.

### D-18 Secondary note text and placeholders fail contrast

- **Severity:** Medium. **Area:** Editor.
- **Evidence:**
  - The spec puts sub-task text and ticked items at 60% ([DESIGN.md:639](../DESIGN.md:639)).
  - The count caption is `opacity-60` ([RowEditor.svelte:274](../src/lib/editor/RowEditor.svelte:274)).
  - The placeholder is at .45 ([RowEditor.svelte:280-284](../src/lib/editor/RowEditor.svelte:280)).
- **Problem:** Ink at 60% is 3.69 to 3.90:1 on light papers and 4.45:1 on dark yellow, which fails 4.5:1. This is real content: every sub-task and every ticked item. The placeholder at 45% is 2.52 to 2.61:1 (light) and 3.20 to 3.74:1 (dark).
- **Fix:** Change the spec:
  - Secondary text at 72%: 5.14 to 5.54:1 light, 5.6:1 or more dark. Ticked items still read as done through the tick and any strike style.
  - Placeholder at 70%: 4.86 to 5.21:1 light, shown only on an empty, focused first row so it can't pass for content.

### D-19 Switch states are hard to see in light mode

- **Severity:** Medium. **Area:** Settings and Welcome.
- **Evidence:** [Switch.svelte:21-29](../src/lib/ui/Switch.svelte:21). Spec at [DESIGN.md:581](../DESIGN.md:581).
- **Problem:** WCAG 1.4.11 asks 3:1 for the parts that show a control's state.
  - **Off:** the track is 1.45:1 against the surface in both themes, and the white thumb on the light off track is 1.45:1.
  - **On, light:** the accent track is 1.71:1 against the surface, and the white thumb on it is also 1.71:1.

  In light mode, on and off differ mainly by hue. Dark "on" is fine at 10.78:1.

- **Fix:** Change the spec: an off track in `ink-disabled` (3.31:1 light, 3.02:1 dark) with the white thumb, and a 1px `accent-ink` border on the "on" track (5.14:1 on the surface).

### D-20 Forced colours (Windows Contrast themes) lose state and edges

- **Severity:** Medium. **Area:** System-wide.
- **Evidence:**
  - The switch thumb is `bg-[#fff]` ([Switch.svelte:29](../src/lib/ui/Switch.svelte:29)).
  - The swatches use rings and background colour ([Swatches.svelte:22](../src/lib/ui/Swatches.svelte:22)).
  - The selected row uses `bg-fill` ([NoteRow.svelte:53](../src/lib/ui/NoteRow.svelte:53)).
  - The note edges are `shadow-note`, and buttons are gradients.
- **Problem:** Forced colours drop gradients and box-shadows and force background colours. As a result:
  - The switch thumb and track merge.
  - Every swatch turns the same Canvas colour.
  - The selected row loses its fill, so you can't see which note is open.
  - Notes lose their edge and become Canvas rectangles on the desktop.
- **Fix:** Use Tailwind's `forced-colors:` variant:
  - **Switch:** a CanvasText border on the track, and `forced-color-adjust-none` on the thumb with a ButtonText fill.
  - **Swatches:** `forced-color-adjust-none`, so the paper colour shows, plus a CanvasText ring on the current one.
  - **Selected row:** `bg-[Highlight] text-[HighlightText]`.
  - **Note window:** a 1px CanvasText border.
  - Test with Night sky and Desert.

### D-21 A failed hotkey shows only in Settings, while three places advertise it

- **Severity:** Medium. **Area:** System-wide.
- **Evidence:** On a registration failure, [hotkey.rs](../src-tauri/src/hotkey.rs) only logs. The keys still show in the sidebar tooltip ([Sidebar.svelte:85](../src/lib/ui/Sidebar.svelte:85)), the empty state ([routes/+page.svelte:323](../src/routes/+page.svelte:323)), the welcome window and the sample note ([welcome.ts:7](../src/lib/welcome.ts:7)).
- **Problem:** If another app already owns Ctrl+Alt+N, every surface still tells people to press it, and nothing happens when they do. Only the Settings row shows the error, and first-run users won't open Settings.
- **Fix:** When registration fails at start-up:
  - The welcome window says "Choose a shortcut for new notes" and offers a button to Settings.
  - The empty state reads "Click New note to make your first note".
  - The sidebar tooltip drops the keys.
  - A one-time Dashboard banner says "Ctrl+Alt+N is used by another app. Choose another shortcut."

### D-22 The kind toggle loses data and is the first header button

- **Severity:** Medium. **Area:** Note window and Editor.
- **Evidence:** `convertContent` at [rows.ts:40-49](../src/lib/rows.ts:40): it drops empty rows (line 44), and drops ticks when converting to text. The toggle is first in the header ([note/\[id\]/+page.svelte:281-292](../src/routes/note/[id]/+page.svelte:281)) and in the pane header.
- **Problem:** The leftmost header button, where people grab to drag, turns a checklist into text and back. Turning into text drops every tick. Turning back drops blank lines. A round trip loses data, and there is no undo. It is also the first focus stop in the header.
- **Fix:**
  - Make the round trip lossless: keep ticks in text as a `[x] ` prefix, and keep blank rows.
  - Move the toggle into the "…" menu as "Turn into text note" or "Turn into checklist", and keep the header for frequent actions.
  - Update the header layout in [DESIGN.md:650](../DESIGN.md:650).

### D-23 Editor basics: Ctrl+A, Delete at the end of a line, Ctrl+Z

- **Severity:** Medium. **Area:** Editor.
- **Evidence:** [08](screenshots/08-editor-delete-at-line-end-does-nothing.jpg), [09](screenshots/09-editor-ctrl-a-selects-one-line.jpg), [10](screenshots/10-editor-backspace-merges-lines.jpg), [11](screenshots/11-editor-ctrl-z-cannot-undo-merge.jpg). See [RowEditor.svelte:97-137](../src/lib/editor/RowEditor.svelte:97).
- **Problem:**
  - Ctrl+A selects one line.
  - Delete at the end of a line does nothing, while Backspace at the start joins lines.
  - Ctrl+Z can't undo a join or a split, so people watch text move with no way back.
- **Fix:**
  - **For 1.0, because it is cheap:** Delete at the end of a line joins the next line, the mirror of Backspace.
  - **Ctrl+A:** the first press selects the line; the second selects every line, and that copies as text.
  - **Ctrl+Z:** a note-level history that intercepts `beforeinput` `historyUndo` and `historyRedo`, with Ctrl+Y and Ctrl+Shift+Z bound as well. See item 2 in [03-qol-polish-and-roadmap.md](03-qol-polish-and-roadmap.md).

### D-24 Alt+F4 closes a note without hiding it (verify)

- **Severity:** Medium. **Area:** Note window.
- **Evidence:** `on_window_event` handles only `Focused` ([notes.rs:93](../src-tauri/src/notes.rs:93)), and the note page has no `onCloseRequested`.
- **Problem:** Alt+F4 on a focused note closes the window, but the note stays `visible`. The Dashboard then offers "Hide" for a note nobody can see, and the note comes back at the next launch.
- **Fix:** Treat CloseRequested on a note as Hide: prevent the close and run the hide path, so Alt+F4 does the same as ×. Re-check Win+D afterwards.

### D-25 There is no Alt+Up / Alt+Down (owner item)

- **Severity:** Low. It is in "Fix before 1.0" because the owner wants it there. **Area:** Editor.
- **Evidence:** THOUGHTS.md and [04](04-thoughts-open-active.md).
- **Fix:** See section 3.1.

### D-26 The welcome window: caption buttons, empty band, no focus

- **Severity:** Low. **Area:** Welcome.
- **Evidence:** [01](screenshots/01-welcome-and-sample-note-dark.jpg). The builder is at [app_windows.rs:78-85](../src-tauri/src/app_windows.rs:78) and the column at [welcome/+page.svelte:78-103](../src/routes/welcome/+page.svelte:78). Spec at [DESIGN.md:517](../DESIGN.md:517).
- **Problem:**
  - A greyed-out maximise button sits in the caption.
  - The content is centred in 480px, which leaves an empty band.
  - Nothing has focus, so Enter does nothing.
  - The spec says the start-with-Windows switch starts off. It shows on in the screenshot because the audit build shares the owner's existing "Stucky Notes" Run entry: the autostart plugin names the entry after the product, not the app identifier (see [03](03-qol-polish-and-roadmap.md#for-your-own-machine-before-you-install-10)). On a clean machine it should start off.
- **Fix:**
  - Add `.minimizable(false)`. With both minimise and maximise off, Windows hides both buttons and shows only close.
  - Top-align the content and add a footer row with "Open Dashboard" (secondary) and "Get started" (primary, autofocused). Or shrink the window to 440 × 420.
  - Check that the switch is off on a clean profile.

### D-27 The time column: a bare, forced 24-hour time

- **Severity:** Low. **Area:** Dashboard.
- **Evidence:** `en-GB` is hard-coded at [dashboard.ts:45](../src/lib/dashboard.ts:45) and [dashboard.ts:50](../src/lib/dashboard.ts:50). Screenshots [05](screenshots/05-dashboard-dark.jpg), [15](screenshots/15-dashboard-light.jpg).
- **Problem:**
  - "07:29" uses 24-hour en-GB whatever the system locale.
  - It doesn't say what happened at 07:29.
  - `now` refreshes only on load, so "today" goes stale if the Dashboard stays open overnight.
- **Fix:**
  - Relative times for recent edits ("Just now", "5 min ago", "Yesterday"), then "12 Nov", with the year only when it isn't this year.
  - Use the system locale.
  - A tooltip with the full time: "Edited 29 Nov 2026, 07:29".
  - "Deleted 3 days ago" in the Trash.
  - Refresh `now` every 60s while the window is visible.

### D-28 `ink-subtle` on a hovered or selected row is 4.45:1

- **Severity:** Low. **Area:** Dashboard.
- **Evidence:** The light `ink-subtle` in [tokens.css](../src/lib/styles/tokens.css) on `fill` ([NoteRow.svelte:53](../src/lib/ui/NoteRow.svelte:53)).
- **Problem:** Times and chip labels drop just under 4.5:1 on a hovered or selected row in light mode.
- **Fix:** Light `ink-subtle` #64666d gives 4.86:1 on fill and 5.17:1 on the canvas. Change the token in DESIGN.md.

### D-29 The "…" menu has one item

- **Severity:** Low. **Area:** Note window.
- **Evidence:** [NoteMenu.svelte:19-29](../src/lib/ui/NoteMenu.svelte:19), [04](screenshots/04-note-more-menu-dark.jpg).
- **Problem:** A menu that holds one destructive action, while useful routes have nowhere to live.
- **Fix:** Show in Dashboard, Copy note text, Turn into text note or checklist (D-22), Keyboard shortcuts, a hairline, then Move to Trash in danger red. Rename it "More actions" (D-34). The colour popover covering the text is acceptable.

### D-30 Resizing can't be discovered

- **Severity:** Low. **Area:** Note window.
- **Evidence:** The transparent `p-2` margin around the paper ([note/\[id\]/+page.svelte:266](../src/routes/note/[id]/+page.svelte:266)) and `MARGIN` in [notes.rs](../src-tauri/src/notes.rs). Screenshots [02](screenshots/02-sample-note-hover-dark.jpg), [18](screenshots/18-note-checklist-hover-light.jpg).
- **Problem:** The resize border sits in the transparent margin outside the paper. The cursor changes over nothing visible, and there is no grip. People won't find out they can resize, and with D-02 they may need to.
- **Fix:**
  - A 16px zone in the paper's bottom-right corner with the `nwse-resize` cursor. On `pointerdown`, call `startResizeDragging('SouthEast')`.
  - Optionally show the `arrow-down-right` MageIcon at 40% ink on hover.
  - Re-check Win+D afterwards.

### D-31 The Settings layout jumps away from Notes

- **Severity:** Low. **Area:** Settings.
- **Evidence:** `mx-auto max-w-140` at [SettingsView.svelte:85](../src/lib/ui/SettingsView.svelte:85). Compare [05](screenshots/05-dashboard-dark.jpg) with [12](screenshots/12-settings-dark-top.jpg).
- **Problem:** Going from Notes to Settings moves the page title about 188px to the right, because the Settings column is centred while the Notes card is left-aligned. It feels like a different app. Sitting on the canvas rather than in a card is per spec and matches Windows 11 Settings, so keep that.
- **Fix:** Left-align the column at the Notes card's content edge and keep the 560px maximum.

### D-32 Settings structure and labels

- **Severity:** Low. **Area:** Settings.
- **Evidence:** [SettingsView.svelte:127-172](../src/lib/ui/SettingsView.svelte:127).
- **Problem:**
  - "Hotkey" is jargon, and its row has no description.
  - "Layer" with "On desktop" and "On top" reads like a graphics setting.
  - There is no place for the shortcuts view or for About.
- **Fix:** Use these groups:
  - **Appearance.**
  - **New notes:** Colour, plus a "Keep new notes on top" switch that replaces Layer.
  - **Keyboard:** "New note shortcut" ("Works in any app") and "All shortcuts" with a View button.
  - **General:** Start with Windows, Win+D.
  - **Backup.**
  - **About.**

  Update the group list in [DESIGN.md:516](../DESIGN.md:516).

### D-33 The segmented control ignores arrow keys

- **Severity:** Low. **Area:** Dashboard and Settings.
- **Evidence:** `role="radiogroup"` and `role="radio"` on plain buttons ([Segmented.svelte:9-18](../src/lib/ui/Segmented.svelte:9)).
- **Problem:** A radio group promises one tab stop and arrow keys. Here every option is its own tab stop, and arrows do nothing. Screen reader users hear "radio group" and press the arrows. The selected border is also faint (1.34:1 light, 1.49:1 dark), though the fill and text colour carry the state.
- **Fix:** A roving tabindex (the checked option 0, the others −1). Left, Right, Up and Down move and select; Home and End jump to the ends. Reverse Left and Right in RTL.

### D-34 Header labels and tooltips

- **Severity:** Low. **Area:** Note window.
- **Evidence:**
  - "More" is at [NoteMenu.svelte:19](../src/lib/ui/NoteMenu.svelte:19); "Colour" is in [ColorPicker.svelte](../src/lib/ui/ColorPicker.svelte).
  - "Keep on top" with `aria-pressed` is at [note/\[id\]/+page.svelte:294-303](../src/routes/note/[id]/+page.svelte:294), and "Hide" is at line 305.
- **Problem:**
  - "More" is vague.
  - The pin's tooltip reads "Keep on top" whether or not the note is on top. The pressed state reaches screen readers only.
  - Native `title` tooltips are light in dark mode and slow to appear.
- **Fix:** "More actions", "Change colour" and "Hide note". For the pin, "Keep on top" when off and "Put back on desktop" when on. Themed tooltips can come later.

### D-35 Hovered and selected rows look the same

- **Severity:** Low. **Area:** Dashboard.
- **Evidence:** Both use `bg-fill` ([NoteRow.svelte:52-53](../src/lib/ui/NoteRow.svelte:52)).
- **Problem:** With the pane open, hovering another row makes two rows look selected.
- **Fix:** Hover at `bg-fill/60`. Selected keeps `bg-fill` and adds a 2px accent bar on the start edge. Re-check `ink-subtle` on the new hover colour together with D-28.

### D-36 The "On desktop" chip is noise

- **Severity:** Low. **Area:** Dashboard.
- **Evidence:** [NoteRow.svelte:73-79](../src/lib/ui/NoteRow.svelte:73). Screenshots [05](screenshots/05-dashboard-dark.jpg), [15](screenshots/15-dashboard-light.jpg), [17](screenshots/17-trash-light.jpg).
- **Problem:** Nearly every row says "On desktop", the default, so the chip that matters ("On top") doesn't stand out. In the Trash the chip means nothing, and the time has no label.
- **Fix:** Show the chip only for "On top". In the Trash, hide it and show "Deleted 3 days ago" (D-27).

### D-37 Right-to-left text

- **Severity:** Low. **Area:** Editor and Dashboard.
- **Evidence:** Physical `pl-6` and `pl-4` at [RowEditor.svelte:227](../src/lib/editor/RowEditor.svelte:227). No `dir` attributes anywhere.
- **Problem:** Arabic or Hebrew notes align left, the checkboxes stay on the left, and mixed text can display out of order.
- **Fix:** `dir="auto"` on each row and on list titles. Logical properties (`ps-*`, `pe-*`, `start`, `end`) instead of left and right.

### D-38 Text scaling and zoom

- **Severity:** Low. **Area:** Editor and Dashboard.
- **Evidence:**
  - The checkbox uses a fixed `mt-1` ([RowEditor.svelte:229-241](../src/lib/editor/RowEditor.svelte:229)), and the caption is fixed at 11.5px ([RowEditor.svelte:274](../src/lib/editor/RowEditor.svelte:274)).
  - [app.html](../src/app.html) has a `text-scale` meta, and the type tokens are in px.
- **Problem:**
  - At Small (12px) the checkbox sits low against the first line; at Large (16px) it sits high.
  - The count caption stays 11.5px at every size.
  - The Dashboard can't be enlarged at all: the `text-scale` meta has no effect on px type, and Ctrl+= and Ctrl+- aren't wired (WCAG 1.4.4).
- **Fix:**
  - Checkbox: `margin-top: calc((1lh - 16px) / 2)`.
  - Caption: `0.8em`.
  - Dashboard: enable `zoom_hotkeys_enabled(true)`.
  - Notes: map Ctrl+=, Ctrl+- and Ctrl+0 to the S/M/L text size, as Raycast does and as the research suggests.
  - Later: rem-based type, so Windows' text size setting reaches the app.

### D-39 Focus gets lost, and Escape does two things

- **Severity:** Low. **Area:** Dashboard.
- **Evidence:** The window keydown handler is at [routes/+page.svelte:221-229](../src/routes/+page.svelte:221). See also [Dialog.svelte](../src/lib/ui/Dialog.svelte).
- **Problem:**
  - After closing the pane, moving a row to the Trash or confirming a dialog, focus falls to the body, and keyboard users start again from the top.
  - Escape in the search field clears it (native behaviour) and closes the pane in the same keystroke.
- **Fix:**
  - Return focus to the row that opened the pane.
  - After a row goes to the Trash, focus the next row, or the previous one if it was last.
  - After a dialog, focus the next logical control.
  - In search, the first Escape only clears the text (stop propagation), and the second closes the pane.

### D-40 Backup and export messages

- **Severity:** Low. **Area:** Settings.
- **Evidence:**
  - Raw `error.message` is shown at [BackupSettings.svelte:41-48](../src/lib/ui/BackupSettings.svelte:41).
  - The results are at lines 62, 72 and 115.
  - The backup errors are in [backup.ts:95-107](../src/lib/backup.ts:95).
- **Problem:** People see OS errors as the OS words them, and results list parts that are zero ("0 updated").
- **Fix:** Map the common failures (permission denied, disk full, file in use, not found) to a plain sentence with a next step. Drop the zero parts. See section 5.

### D-41 The slider's hit area is 4px

- **Severity:** Low. **Area:** Settings.
- **Evidence:** `h-1` at [Slider.svelte:31](../src/lib/ui/Slider.svelte:31).
- **Problem:** Only the 4px track (3.25px today) and the thumb take a click.
- **Fix:** Make the input 20px tall and transparent, and draw the 4px track with `::-webkit-slider-runnable-track`.

### D-42 The Trash pane is read-only with no explanation

- **Severity:** Low. **Area:** Dashboard.
- **Evidence:** The `readonly` prop at [NotePane.svelte:14-51](../src/lib/ui/NotePane.svelte:14) and [17](screenshots/17-trash-light.jpg).
- **Problem:** A trashed note opens in the pane, and typing does nothing. There is no explanation and no Restore button in the pane. Separately, the colour popover in the pane opens leftward over the list.
- **Fix:** A line at the top of the pane, "In the Trash. Restore it to edit.", with a Restore button and the deletion date. The popover direction is acceptable.

### D-43 The tray menu

- **Severity:** Low. **Area:** Tray.
- **Evidence:** [tray.rs:48-55](../src-tauri/src/tray.rs:48). Every accelerator is `None`.
- **Problem:**
  - "New note" doesn't show its keys.
  - "Dashboard" is a noun among verbs.
  - "Quit" is ambiguous in a tray full of other apps' icons.
- **Fix:**
  - Pass the hotkey text as the accelerator so Windows shows it right-aligned, and check that it doesn't register a second handler.
  - Rename to "Open Dashboard" and "Quit Stucky Notes".
  - The version belongs in About (D-13).

### D-44 Every note is called "Note"

- **Severity:** Low. **Area:** Note window and Editor.
- **Evidence:** `.title("Note")` at [notes.rs:62](../src-tauri/src/notes.rs:62). Unlabelled row spans at [RowEditor.svelte:252-271](../src/lib/editor/RowEditor.svelte:252).
- **Problem:** Narrator, and any tool that lists windows, calls every note "Note". (Notes are `WS_EX_TOOLWINDOW`, so they don't appear in Alt+Tab.) Rows are unnamed text boxes with no position or checked state.
- **Fix:**
  - Window title: the first line plus " - Stucky Notes", debounced.
  - Rows: `role="list"` with `listitem` children, each holding the checkbox (with its checked state) and a text box labelled "Item 3 of 8".
  - Re-check Win+D after the title change.

### D-45 The design showcase is incomplete

- **Severity:** Low. **Area:** System-wide (dev only).
- **Evidence:** [dev/design/+page.svelte](../src/routes/dev/design/+page.svelte) has Colours, Type, Elevation, Buttons, Icons and Note paper. It shows `mage/trash`, where DESIGN.md asks for `trash-2` for Empty Trash and Delete forever ([DESIGN.md:482](../DESIGN.md:482)).
- **Problem:** The showcase is missing the switch, slider, segmented control, kbd, swatches, popover, dialog, note header, settings row and note row. A size ruler (a 52px row next to a 52px bar) would have caught D-01 on day one.
- **Fix:** Add those components with their spec sizes printed beside them. Check that the Trash actions use `trash-2`.

### D-46 The search field's clear button is the browser's ×

- **Severity:** Nit. **Area:** Dashboard.
- **Evidence:** `type="search"` at [SearchInput.svelte:16](../src/lib/ui/SearchInput.svelte:16). DESIGN.md bans non-MageIcon glyphs ([DESIGN.md:467](../DESIGN.md:467)).
- **Fix:** Hide `::-webkit-search-cancel-button` and add an `IconButton` with `multiply`, shown when the field has text.

### D-47 The focus ring is clipped on the outer header buttons

- **Severity:** Nit. **Area:** Note window.
- **Evidence:** The header has 2px padding at each end. The global ring uses offset 2 ([layout.css:235-238](../src/routes/layout.css:235)).
- **Fix:** `outline-offset: -2px` on `NoteHeaderButton`.

### D-48 The switch thumb ignores reduced motion

- **Severity:** Nit. **Area:** Settings and Welcome.
- **Evidence:** `transition-transform` at [Switch.svelte:29](../src/lib/ui/Switch.svelte:29).
- **Fix:** `motion-reduce:transition-none` on the thumb.

### D-49 The build drifts from the spec

- **Severity:** Nit. **Area:** System-wide.
- **Evidence and fix:**

| Item                   | Spec                                    | Build                                                      | Change                  |
| ---------------------- | --------------------------------------- | ---------------------------------------------------------- | ----------------------- |
| Kbd text               | `ink-muted` (6.57:1 light, 6.75:1 dark) | `ink-subtle` ([Kbd.svelte:9](../src/lib/ui/Kbd.svelte:9))  | Build                   |
| Kbd radius and padding | 5px, 3px 6px                            | `rounded-xs`, `px-1`                                       | Build                   |
| Dialog padding         | 24px                                    | `p-5` ([Dialog.svelte:31](../src/lib/ui/Dialog.svelte:31)) | Build (`p-6`)           |
| Nav item height        | 34px                                    | `h-9`, 36px after D-01                                     | Spec: 36 is on the grid |
| Switch duration        | 150ms                                   | 120ms                                                      | Build                   |

### D-50 DESIGN.md contradicts itself in three places

- **Severity:** Nit. **Area:** System-wide (spec).
- **Evidence and fix:**
  - **The middle dot.** The settings-row example "Exported 12 notes · Show folder" ([DESIGN.md:605](../DESIGN.md:605)) uses the middle dot that [DESIGN.md:467](../DESIGN.md:467) bans. Rewrite the example with spacing.
  - **The 4px grid.** The base unit is 4px ([DESIGN.md:509](../DESIGN.md:509)), yet the spec uses 34, 22 and 18, and padding of 18px 20px and 3px 6px. Either move them onto the grid (36, 24, 20) or say which sizes are deliberate exceptions.
  - **Toasts.** They are listed as not designed ([DESIGN.md:739](../DESIGN.md:739)), but D-09 needs them. Add the toast spec.

---

## 3. The THOUGHTS.md items: design side

The implementation is in [04](04-thoughts-open-active.md). This section adds the design decisions and marks where I disagree.

### 3.1 Alt+Up / Alt+Down moves a line

I agree with 04's behaviour table: a top-level row moves as a block with its sub-tasks, and a sub-task moves one line and may change parent. It matches VS Code and outliners.

Design additions:

- **Keys.** Alt+Up and Alt+Down, plus Alt+Shift+Up and Alt+Shift+Down as an alias with the same behaviour. Office and OneNote use the Shift form, so people arrive with either habit.
- **Alt menu mode.** Call `preventDefault` on both, and check that releasing Alt doesn't send focus to the window's system menu.
- **No animation.** The move is instant. It is keyboard-driven and repeats while the key is held, so any animation makes held keys feel laggy.
- **Caret and scrolling.** Keep the caret at the same character and scroll the row into view, as 04 has it.
- **Screen readers.** Announce each move in a polite live region: "Moved up, 3 of 8".
- **Edges and read-only.** At the top or bottom, do nothing: no shake, no sound. In the read-only Trash pane, do nothing.
- **Showing the keys.** Unicode arrows are banned ([DESIGN.md:467](../DESIGN.md:467)), so the shortcuts sheet shows an Alt key plus a key holding the `arrow-up` or `arrow-down` MageIcon, with an `aria-label` of "Up" or "Down". Kbd needs to accept an icon for this.

Where I disagree with 04:

1. **Ticks.** 04's `untickBrokenParents` keeps `toggleRow`'s rule (a ticked parent has every sub-task ticked). The cost is that a move stops being its own inverse. Move an unticked sub-task under a ticked parent and back, and the parent stays unticked. So 04's "Alt+the other arrow undoes it" isn't true in that case. I lean towards moves never changing ticks. If the owner prefers 04's rule, which is consistent with unticking a sub-task today, keep it, but don't promise "the other arrow undoes it" anywhere in the UI or the release notes. The stakes are low either way; pick one on purpose.
2. **Office alias.** 04 doesn't mention Alt+Shift. Add it, at no extra cost.

### 3.2 A shortcuts view in Settings

I agree with 04 on four points:

- a modal dialog;
- the data kept in `src/lib/shortcuts.ts`;
- the new-note row read from `settings.hotkey`;
- Ctrl+/ in the Dashboard, plus the three gaps it closes: Ctrl+Enter, Ctrl+N, and `event.code` for Ctrl+X.

Where I disagree with 04:

1. **Placement.** The "New notes" group holds defaults for new notes (colour, layer). A list of every shortcut doesn't belong there. Make a **Keyboard** group with two rows:
   - "New note shortcut", which is today's Hotkey row.
   - "All shortcuts", with a View button.

   That still satisfies THOUGHTS.md ("below the keybind option") and reads correctly (D-32).

2. **Icon.** `mage/command` is the Mac ⌘ key, which is wrong on Windows, and ⌘ is on the banned glyph list. Give "All shortcuts" the `keyboard` icon and "New note shortcut" `file-plus` (it makes a note). Update the icon table in DESIGN.md.
3. **Width.** `w-[28rem]` renders at 364px under the 13px root. Use `w-120`, which is 480px after D-01.

The dialog:

- **Header:** the title "Keyboard shortcuts" in the headline style, with a close icon button (`multiply`) top right.
- **Body:** groups with a label each: "Anywhere", "In a note", "In a checklist", "Dashboard". Rows are 32px, with the action on the left in `body` and `ink`, and the keys on the right as Kbd. Hairlines go between groups, not between rows.
- **Scrolling:** the body scrolls with `scrollbar-app` once it is taller than the window allows (max height `100vh - 96px`).
- **Footer:** the caption "Press [Ctrl] [/] in the Dashboard to open this", and a Done button on the right.
- **Mouse actions:** "Ctrl + click" is a Ctrl key followed by the word "click".
- **Only real keys:** list a key only once it exists. Drop the rows for D-06 and D-23 if those slip.
- **From a note:** a "Keyboard shortcuts" item in the note's "…" menu (and optionally Ctrl+/ in a note) opens the Dashboard on Settings with the dialog open. That needs only a keydown and a `take_view`, and no change to the note window, so it keeps clear of Win+D. It can wait until after 1.0.

Proposed content. New keys are marked with their finding.

| Group          | Action                           | Keys                                     |
| -------------- | -------------------------------- | ---------------------------------------- |
| Anywhere       | New note                         | the chosen shortcut (Ctrl Alt N)         |
| In a note      | New line                         | Enter                                    |
|                | Join with the line above         | Backspace at the start of a line         |
|                | Join with the line below         | Delete at the end of a line (D-23)       |
|                | Cut the whole line               | Ctrl X, with nothing selected            |
|                | Move between lines               | Up, Down                                 |
|                | Move a line                      | Alt Up, Alt Down (D-25)                  |
|                | Open a link                      | Ctrl + click                             |
|                | Leave the text                   | Esc (D-06)                               |
| In a checklist | Tick or untick                   | Ctrl Enter (D-06)                        |
|                | Make a sub-task                  | Tab                                      |
|                | Move it back out                 | Shift Tab, or Enter on an empty sub-task |
| Dashboard      | Search                           | Ctrl F                                   |
|                | Clear the search, close the note | Esc                                      |
|                | New note                         | Ctrl N (04)                              |
|                | Keyboard shortcuts               | Ctrl / (04)                              |

### 3.3 The Settings scrollbar

I agree with 04's utility: 12px wide, a 4px transparent border, no arrows, `scrollbar-width` and `scrollbar-color` left unset, applied to [SettingsView.svelte:84](../src/lib/ui/SettingsView.svelte:84) and [routes/+page.svelte:301](../src/routes/+page.svelte:301), with a DESIGN.md entry. I agree that the bar can sit at the window edge; Windows 11 Settings does the same, and it sits better once D-31 left-aligns the column. Keep 04's name, `scrollbar-app`.

Where I disagree with 04:

1. **The resting thumb is too faint.** `--hairline-strong` is 1.31:1 on the light canvas and about 1.5:1 on dark. Settings has no other cue that it scrolls. Use `ink-subtle` at 45% (1.82:1 light, 1.96:1 dark) at rest, and full `ink-subtle` on hover (4.73:1, 5.29:1), which matches 04's hover.
2. **The thumb needs a minimum height**, so a long note list keeps a thumb you can grab.
3. **Use it in the shortcuts dialog body too.**

The two changed lines in 04's utility:

```css
&::-webkit-scrollbar-thumb {
	border: 4px solid transparent;
	border-radius: 9999px;
	background: color-mix(in srgb, var(--ink-subtle) 45%, transparent) padding-box;
	min-height: 40px;
}
```

Apply the same idea to the notes: in `scrollbar-note`, the thumb should be visible at rest (note ink at 30%, D-07) and stronger on hover. Check both under a Contrast theme. If a thumb disappears there, add a `forced-colors` rule with CanvasText.

### 3.4 The dev links

This item is already done in the build. The links render only under `{#if dev && !collapsed}` ([Sidebar.svelte:68](../src/lib/ui/Sidebar.svelte:68)), with `dev` from `$app/env`, and the `/dev/*` routes don't exist in a release build. Check it once in a release build, then move the item to Resolved.

---

## 4. Accessibility: measured contrast

Ratios use the WCAG 2.x formula on the composited colours. Ranges cover the six papers, or the surfaces named. The targets are 4.5:1 for text (1.4.3) and 3:1 for UI parts and state (1.4.11).

### Inside notes

| Pair                                        | Light          | Dark                  | Needs                    | Result                                         | Finding |
| ------------------------------------------- | -------------- | --------------------- | ------------------------ | ---------------------------------------------- | ------- |
| Note ink on paper                           | 11.00 to 12.61 | 9.22 to 12.56         | 4.5                      | Pass                                           |         |
| Note ink on the header wash                 | 9.88 to 11.30  | 10.69 to 13.61        | 4.5                      | Pass                                           |         |
| Ink at 60% (sub-tasks, ticked items, count) | 3.69 to 3.90   | 4.45 (yellow) to 5.48 | 4.5                      | **Fail** light, dark yellow                    | D-18    |
| Placeholder at 45%                          | 2.52 to 2.61   | 3.20 to 3.74          | 4.5                      | **Fail**                                       | D-18    |
| Header icons at 55% on the header           | 3.12 to 3.27   | 4.40 to 5.07          | 3                        | Pass, barely                                   | D-08    |
| Header wash against paper                   | 1.11 to 1.12   | 1.08 to 1.16          | (a cue, no WCAG minimum) | Too faint                                      | D-07    |
| Scrollbar thumb at rest                     | 1.08 to 1.16   | 1.08 to 1.16          | 3                        | **Fail**                                       | D-07    |
| Scrollbar thumb on hover                    | 1.46 to 1.80   | 1.46 to 1.80          | 3                        | **Fail**                                       | D-07    |
| Focus ring on paper                         | 3.70 to 4.24   | 6.05 to 8.24          | 3                        | Pass                                           |         |
| Proposed: ink at 72%                        | 5.14 to 5.54   | 5.6 or more           | 4.5                      | Pass                                           | D-18    |
| Proposed: thumb at rest, ink at 30%         | 1.79 to 1.83   | 2.23 to 2.44          | 3                        | Better, not 3:1 (the fade cue covers the rest) | D-07    |

### App chrome

| Pair                                                       | Light                     | Dark                       | Needs                   | Result                                              | Finding |
| ---------------------------------------------------------- | ------------------------- | -------------------------- | ----------------------- | --------------------------------------------------- | ------- |
| `ink` on surface                                           | 18.86                     | 16.32                      | 4.5                     | Pass                                                |         |
| `ink-muted` on surface / canvas                            | 7.21 / 6.51               | 7.22 / 7.66                | 4.5                     | Pass                                                |         |
| `ink-subtle` on surface / canvas                           | 5.24 / 4.73               | 4.98 / 5.29                | 4.5                     | Pass                                                |         |
| `ink-subtle` on fill (hovered or selected row)             | 4.45                      | 4.66                       | 4.5                     | **Fail** light                                      | D-28    |
| `ink-subtle` on sunken / kbd                               | 4.85 / 4.77               | 5.19 / 4.66                | 4.5                     | Pass                                                |         |
| `ink-muted` on kbd (spec)                                  | 6.57                      | 6.75                       | 4.5                     | Pass                                                | D-49    |
| `ink-disabled` on surface / canvas                         | 3.31 / 2.99               | 3.02 / 3.20                | exempt                  | n/a                                                 |         |
| Hidden row (45%) on surface / fill                         | 3.03 / 2.94               | 4.14 / 4.09                | 4.5                     | **Fail**                                            | D-17    |
| Proposed hidden row (65% light, 60% dark)                  | 5.88 / 5.51               | 6.44 / 6.23                | 4.5                     | Pass                                                | D-17    |
| `accent-ink` on surface / canvas                           | 5.14 / 4.64               | 10.26 / 10.88              | 4.5                     | Pass                                                |         |
| `accent-ink` on fill                                       | 4.36                      | 9.58                       | 4.5 text, 3 icon        | Icons pass; text fails in light                     | D-28    |
| `on-accent` on accent / accent bottom                      | 10.59 / 9.60              | 10.59 / 8.40               | 4.5                     | Pass                                                |         |
| `danger` on surface / raised                               | 5.06 / 4.61               | 6.81 / 6.37                | 4.5                     | Pass                                                |         |
| `success` on surface                                       | 4.69                      | 8.49                       | 4.5                     | Pass                                                |         |
| Focus ring on canvas / surface                             | 4.64 / 5.14               | 10.88 / 10.26              | 3                       | Pass                                                |         |
| Switch on: accent track against surface                    | 1.71                      | 10.78                      | 3                       | **Fail** light                                      | D-19    |
| Switch on: white thumb on accent                           | 1.71                      | n/a                        | 3                       | **Fail** light                                      | D-19    |
| Switch off: track against surface                          | 1.45                      | 1.44                       | 3                       | **Fail**                                            | D-19    |
| Switch off: white thumb on track                           | 1.45                      | 12.83                      | 3                       | **Fail** light                                      | D-19    |
| Proposed off track (`ink-disabled`)                        | 3.31                      | 3.02                       | 3                       | Pass                                                | D-19    |
| Proposed on border (`accent-ink`)                          | 5.14                      | 10.26                      | 3                       | Pass                                                | D-19    |
| Segmented selected border                                  | 1.34                      | 1.49                       | 3 if it is the only cue | Fill and text carry it                              | D-33    |
| Swatch against surface                                     | 1.21 (mint) to 1.39       | 1.24 to 1.69               | 3                       | **Fail**                                            | D-05    |
| Swatch ring (`hairline-strong`) against surface            | 1.45                      | 1.44                       | 3                       | **Fail**                                            | D-05    |
| Proposed swatch ring                                       | 1.67 to 2.72 (400 shades) | 13.3 to 15.2 (light paper) | 3                       | Dark passes; light rings plus the fill read clearly | D-05    |
| App scrollbar thumb, 04's (`hairline-strong`) on canvas    | 1.31                      | about 1.5                  | 3                       | Too faint                                           | 3.3     |
| App scrollbar thumb, proposed (`ink-subtle` 45%) on canvas | 1.82                      | 1.96                       | 3                       | Better at rest; hover passes (4.73, 5.29)           | 3.3     |
| Hairline against surface                                   | 1.25                      | 1.17                       | decorative              | n/a                                                 |         |

### Other checks

| Check                          | Result                                                                 | Finding    |
| ------------------------------ | ---------------------------------------------------------------------- | ---------- |
| Keyboard reaches every control | **No**: note header and checkboxes can't be reached from the text      | D-06       |
| No keyboard trap               | **Fails** in every note (Tab)                                          | D-06       |
| Target size 24 × 24 (2.5.8)    | **Fails**: note header buttons, slider                                 | D-08, D-41 |
| Focus visible                  | Pass, except the outer header buttons are clipped                      | D-47       |
| Focus kept after actions       | **No**: pane close, Trash, dialogs                                     | D-39       |
| Reduced motion                 | Popovers pass; the switch thumb doesn't                                | D-48       |
| Forced colours                 | **Fails**: switch, swatches, selected row, note edges                  | D-20       |
| Resize text (1.4.4)            | Notes have S/M/L; the Dashboard can't zoom                             | D-38       |
| Names and roles                | Every window is "Note"; rows unnamed; segmented control without arrows | D-44, D-33 |
| Status messages (4.1.3)        | The hotkey recorder is live; Trash and restore results are not         | D-09, D-40 |
| RTL                            | Not supported                                                          | D-37       |

---

## 5. Copy review

These follow DESIGN.md's voice: sentence case, plain words, keys as Kbd wherever they can be. Where Kbd can't render (tooltips, menus, note text), write "Ctrl+Alt+N", the Windows convention. Today the app mixes "Ctrl + Alt + N", "Ctrl Alt N" and "Ctrl+Alt+N".

| Where                       | Now                                                                                                                                                                                                                                                | Suggested                                                                                                                                  | Why                                                |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------- |
| Welcome, 2nd line           | "Notes stay on your desktop. Click the tray icon for the Dashboard, where every note is listed."                                                                                                                                                   | "Your notes stay on the desktop. To see them all, open Stucky Notes from the Start menu, or click its icon in the taskbar's hidden icons." | Windows 11 hides new tray icons (D-03).            |
| Welcome, 3rd line           | "The note beside this window has a few things to try."                                                                                                                                                                                             | "Try the checklist in the note beside this window."                                                                                        | Shorter, and it says what the note is.             |
| Welcome switch              | "Start Stucky Notes when Windows starts"                                                                                                                                                                                                           | "Start with Windows", caption "Your notes come back after a restart"                                                                       | One name per setting, matching Settings.           |
| Welcome buttons             | "Get started"                                                                                                                                                                                                                                      | Keep, plus a secondary "Open Dashboard"                                                                                                    | D-03, D-26.                                        |
| Sample note, 1st item       | "Make a new note anywhere with Ctrl + Alt + N"                                                                                                                                                                                                     | "Press Ctrl+Alt+N anywhere for a new note"                                                                                                 | Action first; standard key format.                 |
| Sample note, items 3 to 5   | "Hover over me to see my buttons" / "Pin me on top of other windows" / "Give me another colour"                                                                                                                                                    | One item: "Hover my top strip for colour, pin and more"                                                                                    | Fits the note (D-02).                              |
| Sample note, last item      | "Click the tray icon to see every note in the Dashboard"                                                                                                                                                                                           | "Open Stucky Notes from the Start menu to see every note"                                                                                  | D-03.                                              |
| Sample note, kept           | "Drag me by my top strip", "Tick tasks off as you go", "Press Tab to tuck a task under the one above"                                                                                                                                              | Keep                                                                                                                                       | Good voice.                                        |
| Note header                 | "More"                                                                                                                                                                                                                                             | "More actions"                                                                                                                             | Says what it holds.                                |
| Note header                 | "Colour"                                                                                                                                                                                                                                           | "Change colour"                                                                                                                            | A verb for a button.                               |
| Note header                 | "Hide"                                                                                                                                                                                                                                             | "Hide note"                                                                                                                                | Clear next to "More actions".                      |
| Note header pin             | "Keep on top" (both states)                                                                                                                                                                                                                        | Off: "Keep on top". On: "Put back on desktop"                                                                                              | The tooltip follows the state (D-34).              |
| Search                      | "Search"                                                                                                                                                                                                                                           | "Search notes"                                                                                                                             | Says what it searches.                             |
| Empty state, no notes       | "Press [Ctrl] [Alt] [N] to make your first note."                                                                                                                                                                                                  | "Press [Ctrl] [Alt] [N] or click New note to make your first note."                                                                        | Still true if the hotkey fails (D-21).             |
| Empty state, Hidden filter  | "No hidden notes."                                                                                                                                                                                                                                 | "Notes you hide show up here."                                                                                                             | Says what will appear, like the Trash empty state. |
| Empty state, Visible filter | "No visible notes."                                                                                                                                                                                                                                | "All your notes are hidden."                                                                                                               | Says what is going on.                             |
| Row tooltips                | "Hide", "Show"                                                                                                                                                                                                                                     | "Hide note", "Show note"                                                                                                                   | Matches the note header.                           |
| Delete forever dialog       | "It will be deleted, and this can't be undone."                                                                                                                                                                                                    | "You can't undo this."                                                                                                                     | The title already says what happens.               |
| Empty Trash dialog          | "All 5 notes in the Trash will be deleted. This can't be undone."                                                                                                                                                                                  | "All 5 notes in the Trash will be deleted. You can't undo this."                                                                           | Matches the line above.                            |
| Sidebar tooltip             | "New note (Ctrl Alt N)"                                                                                                                                                                                                                            | "New note (Ctrl+Alt+N)"                                                                                                                    | Standard key format.                               |
| Settings                    | "Hotkey"                                                                                                                                                                                                                                           | "New note shortcut", caption "Works in any app"                                                                                            | Plain words (D-32).                                |
| Settings                    | "Layer" with "On desktop" / "On top"                                                                                                                                                                                                               | Switch: "Keep new notes on top"                                                                                                            | A two-state choice is a switch.                    |
| Hotkey recorder             | "Press the new keys"                                                                                                                                                                                                                               | "Press the keys you want"                                                                                                                  | Friendlier, and still short.                       |
| Hotkey recorder             | "Confirm"                                                                                                                                                                                                                                          | "Save"                                                                                                                                     | Says what happens.                                 |
| Hotkey recorder             | "Discard the new keys"                                                                                                                                                                                                                             | "Cancel"                                                                                                                                   | Standard.                                          |
| Hotkey hint                 | (none)                                                                                                                                                                                                                                             | "[Enter] saves, [Esc] cancels" as Kbd                                                                                                      | The keys already work.                             |
| Hotkey error                | "Another app is using those keys. Try another."                                                                                                                                                                                                    | "Another app already uses these keys. Try a different combination."                                                                        | Clearer next step.                                 |
| Hotkey error                | "Those keys can't be used."                                                                                                                                                                                                                        | "Use two of Ctrl, Alt and Shift, plus a letter or number."                                                                                 | DESIGN.md:583 says the caption explains why.       |
| Back up                     | "Everything in one file you can restore from"                                                                                                                                                                                                      | "All your notes, including the Trash, in one file you can restore from"                                                                    | Says what "everything" covers.                     |
| Export                      | "Every note as a .md file, in a folder you pick"                                                                                                                                                                                                   | "Every note as a .md file, in a folder you pick. Notes in the Trash aren't included."                                                      | Sets expectations.                                 |
| Restore                     | "Adds notes from a backup; newer copies win"                                                                                                                                                                                                       | "Adds notes from a backup. If a note is in both, the newer copy is kept."                                                                  | No semicolon; says what "win" means.               |
| Restore dialog body         | "… replaced by newer copies. Nothing will be deleted."                                                                                                                                                                                             | "Notes you already have are updated when the backup's copy is newer. Nothing is deleted."                                                  | Plainer.                                           |
| Restore result              | "Restored: 3 added, 0 updated"                                                                                                                                                                                                                     | "Added 3 notes." / "Added 3 notes and updated 1." / "… 1 couldn't be read."                                                                | Drop the zero parts (D-40).                        |
| Backup error                | "Not a Stucky Notes backup"                                                                                                                                                                                                                        | "That file isn't a Stucky Notes backup."                                                                                                   | A sentence.                                        |
| Backup error                | "Made by a newer version"                                                                                                                                                                                                                          | "This backup is from a newer Stucky Notes. Update the app, then try again."                                                                | Gives a next step.                                 |
| Raw OS errors               | e.g. "Access is denied. (os error 5)"                                                                                                                                                                                                              | e.g. "Stucky Notes can't save to that folder. Pick another one."                                                                           | D-40.                                              |
| Tray                        | "New note"                                                                                                                                                                                                                                         | "New note", with Ctrl+Alt+N right-aligned                                                                                                  | D-43.                                              |
| Tray                        | "Dashboard"                                                                                                                                                                                                                                        | "Open Dashboard"                                                                                                                           | A verb like its neighbours.                        |
| Tray                        | "Quit"                                                                                                                                                                                                                                             | "Quit Stucky Notes"                                                                                                                        | Unambiguous in a crowded tray.                     |
| Note window title           | "Note"                                                                                                                                                                                                                                             | "{first line} - Stucky Notes"                                                                                                              | Alt+Tab and Narrator (D-44).                       |
| Kept as is                  | "Colour" (British throughout); "Back up" (verb) and "Backup" (noun); "Trash" as a place; "Notes turn solid while you use them"; "Show desktop hides your apps, not your notes"; "Ctrl+click to open"; "Everything in this backup is already here." | Keep                                                                                                                                       | Consistent and clear.                              |
