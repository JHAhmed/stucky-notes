# Stucky Notes 1.0 audit

Audited 29 November 2026 against commit `96970f6` (Version 1.0.0).

**Before acting on any finding, or running a new audit pass, read [DECISIONS.md](DECISIONS.md).** It records what has shipped since and where the owner overrode a recommendation.

| File                                                         | What's in it                                                                                    | IDs        |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- | ---------- |
| [01-design-and-ux.md](01-design-and-ux.md)                   | Design, UI/UX and interactions: 50 findings, measured contrast, a copy review                   | D-xx       |
| [02-code-and-bugs.md](02-code-and-bugs.md)                   | Code, logic and bugs: 28 findings and 12 nits, plus tooling results and test gaps               | C-xx, N-xx |
| [03-qol-polish-and-roadmap.md](03-qol-polish-and-roadmap.md) | QoL and polish: before 1.0, soon after, later, what not to do, and a Win+D regression checklist | Q-xx       |
| [DECISIONS.md](DECISIONS.md)                                 | The owner's decisions on the findings, and what shipped since                                   |            |
| [04-thoughts-open-active.md](04-thoughts-open-active.md)     | The four THOUGHTS.md "Open, Active" items, worked out down to the code                          |            |
| [research/competitors.md](research/competitors.md)           | What 15 other apps do (sticky-notes apps, to-do apps, quick-capture tools), with sources        | _R §n_     |
| [screenshots/](screenshots/)                                 | 21 captures of the running app, light and dark                                                  |            |

## How it was done

- **All of the code was read**: every file under `src/` and `src-tauri/`, the capabilities, `tauri.conf.json`, the migration and the release workflow, compared against README, DESIGN.md and the wayfinder tickets.
- **The app was run as a dev build with its own identifier** (`studio.wurks.stuckynotes.audit`), so it used its own data folder and settings. Your real notes and settings weren't touched. The screenshots and every finding marked "running app" come from that build.
- **The rest were traced** through this repo and the dependency sources, or reproduced in scratch scripts outside the repo. Contrast ratios were computed from `tokens.css` with the WCAG formula.
- **Tooling**:
  - `bun run test`: 138 pass.
  - `bun run check`: clean.
  - `cargo test`: 5 pass.
  - `cargo clippy`: clean on the default lints.
  - `bun run lint`: **fails** (item 30).
- **Three agents did the first pass**, one each for design, code and competitor research. I then re-checked their main findings:
  - **In the code**: C-01, C-03, C-04, C-07, C-09, D-01 and D-03.
  - **In the running app**: D-04.
  - **Against the screenshots**: D-02.
  - **Recomputed**: the contrast numbers for D-05, D-07, D-17, D-18 and the scrollbar.

  All of them held up. Where the agents disagreed, or got a detail wrong, the files have been corrected:
  - Logging in release builds was listed as "later" in 03 and "before 1.0" in 02. It's before 1.0 now in both.
  - 04 took the design agent's corrections on ticks, icons, dialog width and the scrollbar thumb. It also gained the fourth THOUGHTS item, which I had missed.
  - D-44 wrongly said notes appear in Alt+Tab. That's fixed.

## The short version

Nothing here blocks 1.0, and no finding loses notes that are already saved. SQLite writes are durable and the delete paths only touch the Trash.

The findings that matter most aren't visible on day one. **Whatever update and logging behaviour 1.0.0 ships with is what every installed copy has from then on.** Today a downloaded update sits in the tray menu, and most people will never see it there (C-01). Release builds also log nothing (C-08). If a Windows update breaks Win+D, you won't hear why, and the fix won't reach most people. Fix those two first.

After that:

- your THOUGHTS items;
- a handful of places where one click or one key loses something;
- keyboard gaps;
- the first run, which currently cuts off its own instructions and points at a tray icon Windows 11 hides;
- a set of small design fixes.

One decision is bigger than the rest: **D-01**. The whole app renders at 81% of the sizes in DESIGN.md, because the root font is 13px while Tailwind's spacing unit is in `rem`. It's a one-line fix, but every screen changes size, so it needs a visual pass. More under [Decide before 1.0](#decide-before-10).

## The 1.0 ship list

In order. **S** is under an hour or two; **M** is a day or less. ⚠ marks the items that change note windows: run the Win+D checklist after them.

### 1. Frozen into every installed copy

| #   | What                                                                                                                                                           | Effort | Detail                                                                                                          |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | --------------------------------------------------------------------------------------------------------------- |
| 1   | **Install a pending update on Quit, and tell people one is ready.** Today it's a tray menu item and nothing else, and the check loop stops after one download. | M      | [C-01](02-code-and-bugs.md#c-01-high-downloaded-updates-sit-in-the-tray-menu-and-are-never-installed-otherwise) |
| 2   | **An About group in Settings**: the version, the update status, "Check for updates", links. The version appears nowhere in the app.                            | S–M    | [Q-08](03-qol-polish-and-roadmap.md#before-10), [D-13](01-design-and-ux.md#d-13-there-is-no-version-or-about)   |
| 3   | **Log to a file in release builds** (Warn level, rotated).                                                                                                     | S      | [C-08](02-code-and-bugs.md#c-08-medium-release-builds-log-nothing-anywhere)                                     |

### 2. Your THOUGHTS.md items

| #   | What                                                                                                                                                                                                                                     | Effort | Detail                                                                                                                                              |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| 4   | **Alt+Up / Alt+Down moves a line**, with Alt+Shift as an alias. A top-level row moves as a block with its sub-tasks. A sub-task moves one line and can change parent. Moves never change ticks, so moving back always restores the list. | S–M    | [04 §1](04-thoughts-open-active.md#1-altup--altdown-moves-a-line), [01 §3.1](01-design-and-ux.md#31-altup--altdown-moves-a-line)                    |
| 5   | **Keyboard shortcuts view**: a new Keyboard group in Settings holding the hotkey and an "All shortcuts" button. Ctrl+/ in the Dashboard opens the same dialog.                                                                           | S      | [04 §2](04-thoughts-open-active.md#2-a-shortcuts-view-in-settings-below-the-hotkey), [01 §3.2](01-design-and-ux.md#32-a-shortcuts-view-in-settings) |
| 6   | **A slim scrollbar** for Settings and the Dashboard list (`scrollbar-app`), visible at rest.                                                                                                                                             | S      | [04 §3](04-thoughts-open-active.md#3-the-settings-scrollbar)                                                                                        |
| 7   | **The Design and Storage links are already hidden in release builds**, and their pages 404. Look once in the installed build, then move the item to Resolved.                                                                            | —      | [04 §4](04-thoughts-open-active.md#4-the-design-and-storage-links-in-the-sidebar)                                                                   |

### 3. One click or one key loses something

| #   | What                                                                                                                                                                                                                                                                                                               | Effort | Detail                                                                                                                                                                                                    |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 8   | **The text/checklist toggle** clears every tick, and drops blank lines, in one click with no undo. It's also the leftmost header button, where people grab to drag. Restore the old content if you switch back without editing, or confirm when the switch would lose something. Later, move it into the "…" menu. | S      | [C-05](02-code-and-bugs.md#c-05-medium-the-kind-toggle-wipes-ticks-and-blank-lines-in-one-click-with-no-undo), [D-22](01-design-and-ux.md#d-22-the-kind-toggle-loses-data-and-is-the-first-header-button) |
| 9   | ⚠ **Alt+F4 on a note** destroys the window instead of hiding it, so the Dashboard still lists it as visible and unsaved text can go. Five lines: `onCloseRequested` → `hide()`.                                                                                                                                    | S      | [C-04](02-code-and-bugs.md#c-04-medium-altf4-on-a-note-destroys-it-without-hiding-or-saving), D-24                                                                                                        |
| 10  | **Switching between the Dashboard pane and the same note's window** can overwrite what you just typed, because the "it changed" event arrives after focus has moved.                                                                                                                                               | S      | [C-02](02-code-and-bugs.md#c-02-medium-typing-is-lost-when-you-switch-between-the-dashboard-pane-and-the-same-notes-window)                                                                               |
| 11  | **Links in the Dashboard pane** say "Ctrl+click to open" but do nothing. A one-line permission in `default.json`.                                                                                                                                                                                                  | S      | [C-09](02-code-and-bugs.md#c-09-medium-ctrlclick-on-a-link-in-the-dashboard-pane-does-nothing-missing-permission)                                                                                         |
| 12  | ⚠ **Notes shown at launch or by Show all think they're unfocused**, so the first drag doesn't move their home and the header stays faded while you type.                                                                                                                                                           | S      | [C-03](02-code-and-bugs.md#c-03-medium-notes-are-shown-and-focused-before-the-page-listens-so-the-page-thinks-theyre-unfocused)                                                                           |

### 4. Keyboard

Items 13–17 are a few lines each in `RowEditor.svelte` and `rows.ts`, so do them in the same pass as item 4.

| #   | What                                                                                                                                                                  | Effort | Detail                                                                                                                                                                 |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 13  | **Escape leaves the text** for the header, and Escape in the header goes back. Today Tab always indents, so keyboard users can't reach colour, pin, the menu or hide. | S      | [D-06](01-design-and-ux.md#d-06-the-keyboard-cant-tick-tasks-and-tab-traps-focus), C-10                                                                                |
| 14  | **Ctrl+Enter ticks the current item.** There's no keyboard way to tick today.                                                                                         | S      | [Q-04](03-qol-polish-and-roadmap.md#before-10), D-06                                                                                                                   |
| 15  | **Delete at the end of a line joins the next line.** Today it does nothing.                                                                                           | S      | [Q-06](03-qol-polish-and-roadmap.md#before-10), [C-06](02-code-and-bugs.md#c-06-medium-editor-ctrlz-cant-undo-structural-edits-delete-ctrla-and-ctrlx-misbehave), D-23 |
| 16  | **The Ctrl+X line cut** checks `event.key === 'x'`, so it fails with Caps Lock on or on a non-Latin layout. Use `event.code === 'KeyX'`.                              | S      | [Q-10](03-qol-polish-and-roadmap.md#before-10), C-06                                                                                                                   |
| 17  | **Clicking blank paper puts the caret in the note.** Today a click below the last line, or right of a short one, does nothing (confirmed in the app).                 | S      | [D-04](01-design-and-ux.md#d-04-clicking-blank-paper-doesnt-place-the-caret)                                                                                           |
| 18  | **Ctrl+N in the Dashboard** makes a new note.                                                                                                                         | S      | [Q-05](03-qol-polish-and-roadmap.md#before-10)                                                                                                                         |
| 19  | **Key hints in the tray menu** (`"New note\tCtrl+Alt+N"`).                                                                                                            | S      | [Q-09](03-qol-polish-and-roadmap.md#before-10)                                                                                                                         |

These also fill the gaps the shortcuts dialog (item 5) would otherwise show.

### 5. First run

| #   | What                                                                                                                                                                                                                                                                                                          | Effort | Detail                                                                                                                                                                                                                          |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 20  | ⚠ **The sample note is cut off.** Its last items, the ones about the Dashboard, are below the fold, and nothing shows that it scrolls. Open it at 260 × 360 and cut it to six items.                                                                                                                          | S      | [D-02](01-design-and-ux.md#d-02-the-sample-note-is-cut-off-with-no-sign-that-it-scrolls), [screenshot 02](screenshots/02-sample-note-hover-dark.jpg)                                                                            |
| 21  | **Stop pointing at the tray icon.** Both the welcome window and the sample note say "click the tray icon", and Windows 11 hides new tray icons. Name routes that work, and add an "Open Dashboard" button next to "Get started". Tidy the welcome window too: no maximise button, and focus on "Get started". | S      | [D-03](01-design-and-ux.md#d-03-after-the-first-run-the-dashboard-is-hard-to-find), [D-26](01-design-and-ux.md#d-26-the-welcome-window-caption-buttons-empty-band-no-focus), copy in [01 §5](01-design-and-ux.md#5-copy-review) |

### 6. Design

| #   | What                                                                                                                                                                      | Effort | Detail                                                                                    |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ----------------------------------------------------------------------------------------- |
| 22  | **The note header strip and the note scrollbar are almost invisible** (1.1:1 on the paper). The strip is the only drag handle; the thumb is the only sign a note scrolls. | S      | [D-07](01-design-and-ux.md#d-07-the-note-header-strip-and-scrollbar-are-almost-invisible) |
| 23  | **Dark papers are hard to tell apart**, and their swatches barely show against the surface. New dark paper values and swatch rings, with numbers.                         | S      | [D-05](01-design-and-ux.md#d-05-dark-papers-and-their-swatches-are-hard-to-tell-apart)    |
| 24  | **Themed text selection** instead of the browser's blue on coloured paper.                                                                                                | S      | [D-10](01-design-and-ux.md#d-10-text-selection-is-the-browsers-default-blue)              |
| 25  | **The Dashboard header overflows** at the 720px minimum with the pane open, and at the default width once D-01 lands. Let the search field shrink.                        | S      | [D-15](01-design-and-ux.md#d-15-the-dashboard-header-overflows-when-the-card-narrows)     |
| 26  | **The Dashboard can flash the "make your first note" empty state**, or white in dark mode, before the list loads.                                                         | M      | [D-14](01-design-and-ux.md#d-14-the-dashboard-flashes-on-open)                            |
| 27  | **Undo for Move to Trash**: a toast in the Dashboard, and an in-place "Moved to Trash · Undo" in the note.                                                                | M      | [D-09](01-design-and-ux.md#d-09-move-to-trash-has-no-undo-or-feedback), Q-12              |
| 28  | ⚠ **24px note header with 24px targets.** Today five 18px buttons share a 22px strip, which fails WCAG's target size.                                                     | M      | [D-08](01-design-and-ux.md#d-08-the-note-header-targets-are-small)                        |

If something has to slip, slip 26, 27 and 28 first. All three are fine in 1.0.1.

### 7. Housekeeping

| #   | What                                                                                                                                                                                                                                                       | Effort | Detail                                                                        |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ----------------------------------------------------------------------------- |
| 29  | **Your own autostart entry** points at an old dev build (`target\debug\app.exe`). After installing 1.0, turn Start with Windows off and on in the installed copy. Dev and installed builds share the entry, because the plugin names it after the product. | S      | [03](03-qol-polish-and-roadmap.md#for-your-own-machine-before-you-install-10) |
| 30  | **`bun run lint` fails** on the single-line arrays in `chores.json` and `default.json`, so ESLint never runs. Run `bunx prettier --write src-tauri/capabilities`.                                                                                          | S      | [N-03](02-code-and-bugs.md#nits)                                              |

## Decide before 1.0

- **D-01: the spacing scale.** `html { font-size: 13px }` plus Tailwind's `0.25rem` unit means `w-80`, written for the 320px note pane in DESIGN.md, renders at 260px. Likewise, `h-13` (the 52px note row) renders at 42px. Text is in px, so it stays full size while every box, gap and icon shrinks around it. The class choices show the 4px grid was the intent. The fix is `--spacing: 4px` in `@theme`, and then a pass over every screen against DESIGN.md, plus item 25. Note windows keep their outer size (Rust sets it), but the header and margins inside them grow.
  - **Do it before 1.0** if you can give it a day: it's the cheapest moment, and it's what makes the app feel cramped.
  - **Otherwise make it the first thing in 1.0.1.** It's CSS only, and unlike items 1–3 it isn't frozen into installed copies.
- **The default hotkey, Ctrl+Alt+N, also catches AltGr+N.** On Spanish and Polish layouts that's how you type ñ or ń, so the default would stop people typing that letter in every app ([C-11](02-code-and-bugs.md#c-11-medium-the-default-ctrlaltn-blocks-altgrn-ñ-ń-system-wide)). Changing a default after release changes it for everyone who never picked one, so 1.0 is the cheapest time to decide.
- **Ctrl+Z can't undo anything structural**: Enter, Backspace-merge, Tab, the line cut, paste, the kind switch. It's the biggest editing gap next to other apps. It's also several days' work, so it's [Q-11](03-qol-polish-and-roadmap.md#soon-after-10-10x--11) for 1.0.x. Item 8 covers the worst case in the meantime.
- **`updated_at` moves every time a note is dragged or hidden**, so the Dashboard reshuffles under the pointer. A restore can also pick a moved copy over an edited one ([C-07](02-code-and-bugs.md#c-07-medium-updated_at-moves-on-every-drag-so-edited-times-sort-order-and-restore-are-wrong), [D-16](01-design-and-ux.md#d-16-the-list-reorders-and-times-change-when-nothing-was-edited)). The real fix wants an `edited_at` column in migration 0002, so it's 1.0.x work. Know about it before people start backing up and restoring.

## Win+D

None of the THOUGHTS items touch note windows, layers or focus. These do:

| Item               | Why it touches Win+D                                                                                                                 |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| 9 (C-04)           | Hiding on close instead of destroying changes how a note leaves the layer.                                                           |
| 12 (C-03)          | It changes which note has focus when notes appear, and `set_note_raised` returns early based on focus.                               |
| 20 (D-02)          | The sample note opens at a new size.                                                                                                 |
| 28 (D-08)          | The header height changes, and `HEADER` in `placement.ts` with it.                                                                   |
| D-30, D-44 (later) | A resize grip inside the paper, and per-note window titles.                                                                          |
| C-24 (later)       | The watcher's 250 ms loop does a store read and a full z-order walk each time. Fine for 1.0, but any change to it is a Win+D change. |
| 3 (C-08)           | Not a risk. It's how you'd find out the watcher broke on someone else's PC.                                                          |

After the ⚠ items, run the [Win+D regression checklist](03-qol-polish-and-roadmap.md#wind-regression-checklist) in 03. Steps 2 to 4 (Show Desktop corner, two monitors, restarting Explorer) are the ones your notes list as still untested.

## After 1.0

- [03 "Soon after 1.0"](03-qol-polish-and-roadmap.md#soon-after-10-10x--11): undo, row selection, scheduled backups, ticked-item behaviour, a fuller "…" menu.
- [01 "Soon after 1.0"](01-design-and-ux.md#soon-after-10): contrast for hidden rows, sub-tasks and placeholders (D-17, D-18), forced colours (D-20), and telling people when the hotkey is taken (D-21).
- [02's Low findings](02-code-and-bugs.md#low) and [Nits](02-code-and-bugs.md#nits). I'd take two first:
  - C-12: one failing note stops the launch loop.
  - C-23: F5 reloads a note, and Ctrl+P opens a print dialog.
- [02's test gaps](02-code-and-bugs.md#tests-whats-covered-and-the-gaps-that-matter): a DOM test for RowEditor would have caught most of the editor findings.
- [03 "Later"](03-qol-polish-and-roadmap.md#later-12-and-on): "Hide until…" reminders, roll-up, light formatting, code signing.
