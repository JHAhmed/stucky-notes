# Backlog

Everything still open after 1.1.0, in one place. Gathered on 2026-11-30 from THOUGHTS.md, docs/ideas.md, the audit, the release plans and the research notes, and checked against the code at `f592771`.

**The owner's pass is done (2026-12-01).** Every row has a decision:

- **Phase 2** (64 rows): goes into the [Phase 2 roadmap](superpowers/plans/2026-12-01-phase-2-roadmap.md), which names each row by ID.
- **Phase 3** (5 rows): sign-in, sync, pricing, tombstones and a web editor. Decided after the pass, on 2026-12-01.
- **Roadmap** (12 rows): worth doing, not in Phase 2 or 3 yet. It stays here until a release takes it.
- **Discard** (4 rows): Q-22, R-05, T-01 and D-31 left this file. They're recorded in [audit/DECISIONS.md](../audit/DECISIONS.md) and [ideas.md](ideas.md#decided-against), so they aren't raised again.

**Phase 2 changed shape in the pass.** Sign-in, sync, pricing and tombstones (P-03 to P-06) are Phase 3, not Phase 2, with a web editor (W-01). Phase 2 is the macOS and Linux ports plus the clean-up, checks and smaller features below. P-15 (locking down the webviews) still comes first, before any sign-in.

A row leaves this file when its release ships.

"Checked" means the item is still open in the code. "Not re-checked" means no commit or decision touched it, but I didn't look in the code.

## 1. Phase 2 as first planned

From [ideas.md](ideas.md#sync-and-other-platforms-phase-2) and the [wayfinder map](wayfinder/map.md#out-of-scope).

| #    | Item                   | Notes                                                                                                                                                               | Decision |
| ---- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| P-01 | macOS port             | Native window level, and no Dock icon (Accessory activation policy). The Phase 1 roadmap says macOS comes first.                                                    | Phase 2  |
| P-02 | Linux port             | X11 works fully. Wayland can't force always-on-top, so document that.                                                                                               | Phase 2  |
| P-03 | Optional sign-in       | Better Auth on Cloudflare (Workers + D1).                                                                                                                           | Phase 3  |
| P-04 | Cloud sync             | The local database stays the source of truth. Push and pull; the newer edit wins.                                                                                   | Phase 3  |
| P-05 | Pricing                | Free for now; work it out later.                                                                                                                                    | Phase 3  |
| P-06 | Tombstones for deletes | Delete forever and Empty Trash remove rows for good, so sync can't learn about them. A migration ([chunk 2 plan](superpowers/plans/2026-11-27-chunk-2-storage.md)). | Phase 3  |

## 2. Found in this review, Phase 2-shaped

Not written down as Phase 2 anywhere, but they come with the ports or with sync.

| #    | Item                                         | Notes                                                                                                                                                                                                                                   | Decision |
| ---- | -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| P-07 | Show Desktop on macOS                        | The Mac's own Show Desktop (F11, the trackpad spread, hot corners). Whether notes survive it is the Win+D question again, for the feature that matters most.                                                                            | Phase 2  |
| P-08 | Hotkey defaults on macOS                     | Option+letter types a character on a Mac (Option+N is a dead key), the same trap as AltGr (C-11). Pick a Mac default and reuse the "does it type a character" check.                                                                    | Phase 2  |
| P-09 | Monitors on macOS                            | Monitor names aren't stable there ("Monitor #10145"), `monitorFromPoint` takes logical coordinates on macOS, and there are open tao bugs on mixed DPI and on resizing a hidden window. See [monitors-dpi.md](research/monitors-dpi.md). | Phase 2  |
| P-10 | `home_monitor` is never written (N-02)       | In the schema and the backup format, but nothing saves it, and the saved `scale` isn't used in a rescue. Decide its job before sync carries it between machines. Checked.                                                               | Phase 2  |
| P-11 | Frosted blur on macOS                        | Shelved on Windows ([rounded-acrylic.md](research/rounded-acrylic.md)). On macOS vibrancy is built in and Tauri's `radius` works there, so it may be cheap.                                                                             | Phase 2  |
| P-12 | Getting the Mac app onto Macs                | Unsigned: an ad-hoc signed universal `.dmg` on the GitHub release; people use Open Anyway in Privacy & Security once. Homebrew no longer takes casks that fail Gatekeeper. Signed: Apple's $99 a year. Pairs with R-06.                 | Phase 2  |
| P-13 | A Mac to build and test on                   | CI can build on GitHub's macOS runners, but window levels, the Dock and Show Desktop need hands-on testing.                                                                                                                             | Phase 2  |
| P-14 | A macOS job in the release workflow          | Build, sign the updater files, and add the Mac entry to `latest.json`. A good moment to fix C-26 too.                                                                                                                                   | Phase 2  |
| P-15 | Lock down the webviews before sign-in (C-22) | `"csp": null`, and every window has `sql:allow-execute` and `sql:allow-load`. Harmless today; not once a sign-in token lives in the app. Set a CSP and move SQL behind Rust commands. Checked.                                          | Phase 2  |

## 3. Parked ideas

From [ideas.md](ideas.md) and the "Not in 1.1" list. No phase yet.

| #    | Item                               | Notes                                                                                                                                                                                                                              | Decision |
| ---- | ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| R-01 | Collapse a note to a strip (Q-25)  | As Zhorn, Notezilla and macOS Stickies do. Changes window height: Win+D check. Taken out of 1.2 (owner, 2026-12-02): it may not be needed. The header's double-click now opens the title, so it needs another gesture.             | Roadmap  |
| R-02 | Selecting and editing across rows  | Also THOUGHTS' "multi-line edit". Needs one editable surface or an editor engine. Undo, which it needed first, shipped in 1.1.                                                                                                     | Phase 2  |
| R-03 | Text size from the keyboard (Q-21) | Ctrl+= / Ctrl+- / Ctrl+0. Done in 1.2 (2B chunk 6): they change the one app-wide setting, from any note or the Dashboard.                                                                                                          | Phase 2  |
| R-04 | Scheduled automatic backups (Q-15) | A timer and a rotation on top of `backup.ts`. Sync isn't a backup (it carries deletions too), and people who never sign in have only the local copy. Done in 1.2 (2B chunk 6): one a day to a folder you pick, keeping the last 7. | Phase 2  |
| R-06 | Code signing (Q-28)                | Set aside; the owner raises it again. SignPath Foundation was the pick, Certum the fallback. Now also P-12.                                                                                                                        | Roadmap  |
| R-07 | Frosted blur on Windows            | Two spikes failed: a faint border, and solid whenever the note loses focus.                                                                                                                                                        | Roadmap  |

## 4. Earmarked "1.2 and on"

1.2 never happened: Phase 1 ended with 1.1. These need a new home.

| #    | Item                           | Notes                                                                                                                                                                                                                | Decision |
| ---- | ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| R-08 | Row selection (Q-13)           | Shift+Up/Down at a row's edge selects whole rows, which then copy, cut, delete, indent, move and tick as a group. Lighter than R-02.                                                                                 | Phase 2  |
| R-09 | "Hide until…" reminders (Q-24) | A hidden note with a `wake_at` comes back at that time. Done in 1.2 (2B chunk 4): "Hide until…" in More actions; the note comes back in front without taking focus.                                                  | Phase 2  |
| R-10 | Light formatting (Q-26)        | Bold and strikethrough as Markdown-ish marks, drawn with CSS Highlights like the links. Stored text unchanged.                                                                                                       | Roadmap  |
| R-11 | Arrange and snap (Q-27)        | Align to a grid, "tidy notes on this screen". Done in 1.2 (2B chunk 5): notes snap to each other and the screen's edge (Alt to move freely), and "Tidy notes" in the tray stacks them in columns from the top right. | Phase 2  |

## 5. Phase 3 and after

Sign-in, sync, pricing and tombstones (P-03 to P-06) are Phase 3 too; their rows stay in section 1.

| #    | Item         | Notes                                                                                                  | Decision |
| ---- | ------------ | ------------------------------------------------------------------------------------------------------ | -------- |
| W-01 | A web editor | Read and edit your notes in a browser, on top of sign-in and sync. Owner's idea, 2026-12-01 ("maybe"). | Phase 3  |
| R-12 | Shared lists | After Phase 3: once sync is stable. Conflict handling (look at Yjs), invites, permissions, real time.  | Roadmap  |

## 6. Fell through: features and UX

Audit items marked "Soon after 1.0" or "Later" that no release took and no decision covered.

| #    | Item                                           | Notes                                                                                                                                                                                                                                                                                | Decision |
| ---- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------- |
| D-20 | Forced colours (Contrast themes)               | Selection and scrollbars were done in 1.0. Still open: the switch thumb and track merge, swatches all turn one colour, the selected row loses its fill, notes lose their edge. Checked.                                                                                              | Phase 2  |
| D-27 | The Dashboard's times                          | Forced `en-GB` 24-hour times, no "Edited" label or tooltip, no relative times, nothing in the Trash says when. `now` refreshes only on load (N-04). Checked.                                                                                                                         | Phase 2  |
| D-30 | Resizing can't be discovered                   | The resize border is in the transparent margin. A grip in the paper's corner. Win+D check. Checked.                                                                                                                                                                                  | Phase 2  |
| D-32 | Settings labels                                | The groups now match. Left: "Layer" with On desktop / On top reads like a graphics setting. Not re-checked beyond that.                                                                                                                                                              | Phase 2  |
| D-33 | Segmented control and arrow keys (with C-28)   | A radio group with no arrow keys or roving tabindex. Checked.                                                                                                                                                                                                                        | Phase 2  |
| D-34 | Note header labels                             | "More" is vague; the pin's tooltip reads "Keep on top" either way; native tooltips are light in dark mode. Checked.                                                                                                                                                                  | Phase 2  |
| D-35 | Hovered and selected rows look alike           | Both `bg-fill`. Checked.                                                                                                                                                                                                                                                             | Phase 2  |
| D-37 | Right-to-left text                             | No `dir="auto"`, physical paddings. Checked.                                                                                                                                                                                                                                         | Roadmap  |
| D-38 | Text scaling                                   | The Dashboard can't be zoomed (WCAG 1.4.4), the count caption is a fixed 11.5px, type ignores Windows' text size. The checkbox part was fixed in 1.0. Overlaps R-03.                                                                                                                 | Roadmap  |
| D-39 | Focus after actions; Escape in search          | Focus drops to the page after closing the pane, trashing a row or a dialog. Escape in search clears it and closes the pane at once. Not re-checked.                                                                                                                                  | Phase 2  |
| D-40 | Backup and export messages                     | Raw OS errors, and results that list "0 updated". Checked.                                                                                                                                                                                                                           | Phase 2  |
| D-41 | The slider's hit area is 4px                   | Checked.                                                                                                                                                                                                                                                                             | Phase 2  |
| D-42 | The Trash pane is silently read-only           | No "In the Trash. Restore it to edit." line or Restore button. Checked.                                                                                                                                                                                                              | Phase 2  |
| D-43 | Tray menu labels                               | "Dashboard" and "Quit". Key hints shipped in 1.0. Checked.                                                                                                                                                                                                                           | Phase 2  |
| D-44 | Every note window is called "Note"             | Window title is "Note"; rows aren't a named list. Title change needs a Win+D check. Checked.                                                                                                                                                                                         | Phase 2  |
| O-01 | A short title in the note's header             | From THOUGHTS.md (2026-12-01), owner's item. Optional. Goes with D-44: the window title can use it, falling back to the first line. Needs a column (a migration) and the backup format, room in the 20px header beside its buttons, and a decision on what the Dashboard list shows. | Phase 2  |
| D-46 | The search field's clear ×                     | The browser's own glyph. Checked.                                                                                                                                                                                                                                                    | Phase 2  |
| D-47 | Focus ring clipped on the outer header buttons | Checked.                                                                                                                                                                                                                                                                             | Phase 2  |
| D-48 | Switch thumb ignores reduced motion            | Checked.                                                                                                                                                                                                                                                                             | Phase 2  |
| L-01 | A virtualised Notes list with arrow keys       | From audit 01's "Later", not a finding. Arrow keys done in 1.2 (2B chunk 3); virtualising left out until a list gets slow (owner, 2026-12-02).                                                                                                                                       | Phase 2  |
| L-02 | Drag to reorder the list                       | Same. Done in 1.2 (2B chunk 3): the "Your order" sort, a grip on hover, Alt+Up / Alt+Down.                                                                                                                                                                                           | Phase 2  |
| L-03 | Auto-tick the sample note as people do things  | Same.                                                                                                                                                                                                                                                                                | Roadmap  |
| L-04 | Themed tooltips                                | Same. Goes with D-34.                                                                                                                                                                                                                                                                | Roadmap  |

## 7. Fell through: code

Low findings and nits from [audit/02](../audit/02-code-and-bugs.md). C-12, C-16 and C-23 shipped.

| #    | Item                                                                       | Notes                                                                                                                       | Decision |
| ---- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | -------- |
| C-13 | Two quick `open_note` calls race                                           | The second fails with "already exists" and the list goes stale. Checked.                                                    | Phase 2  |
| C-14 | A note page whose setup throws stays as a hidden webview                   | `setUp()` has no catch. Rare. Checked.                                                                                      | Phase 2  |
| C-15 | Quit and Restart wait a fixed 500 ms                                       | The Dashboard now saves on `app:before-exit`. Still a blind wait, and the update path skips exit cleanup. Checked.          | Phase 2  |
| C-17 | Autostart can say "on" and point at an old exe                             | Refresh the path at launch; give dev builds their own entry name. Checked.                                                  | Phase 2  |
| C-18 | No IME guard on Enter and Backspace                                        | Japanese, Chinese and Korean input. Matters more with Mac users. Checked.                                                   | Roadmap  |
| C-19 | Two leading spaces become an indent on reload                              | In text notes. Fix or document. Checked.                                                                                    | Phase 2  |
| C-20 | CRLF and `- [X]` aren't parsed                                             | Pasting a Markdown checklist doubles the boxes. Checked.                                                                    | Phase 2  |
| C-21 | Drag-and-drop text bypasses the rows; an image paste deletes the selection | Image paste fixed in 2A chunk 2. The drop half is discarded ([decisions](../audit/DECISIONS.md)): drops never reach a note. | Phase 2  |
| C-24 | The Win+D watcher reads the settings store every tick                      | And walks the z-order with no cap, even when the setting is off. Any change is a Win+D change. Checked.                     | Phase 2  |
| C-25 | Notes that never get focus stay at normal memory priority                  | Suspected in the audit. Checked that only focus changes flip it.                                                            | Phase 2  |
| C-26 | Release workflow hardening                                                 | Actions pinned by tag next to the signing key, no `cargo test` / `clippy` / lint in CI. Checked. See P-14.                  | Phase 2  |
| C-27 | Restore uses a merge computed before the confirm                           | Row by row, no transaction; open windows don't move. Checked.                                                               | Phase 2  |
| C-28 | Accessibility basics                                                       | Rows are unnamed textboxes; Dialog has no `aria-labelledby`; Segmented as D-33. Checked.                                    | Phase 2  |
| C-29 | A minimised note's 160×28 size gets saved as its real size                 | Seen 2026-12-01 on three dev notes. tao 0.37.3 lacks tao#1419; no tao release has it yet. Checked.                          | Phase 2  |
| N-01 | `noteBlur` setting nobody reads                                            | Left from the blur spike. Checked.                                                                                          | Phase 2  |
| N-05 | Migrations listed by hand in `lib.rs`                                      | A test comparing it with the folder. Checked (no Rust test in `lib.rs`).                                                    | Phase 2  |
| N-06 | `key in COLUMNS` accepts prototype keys                                    | `Object.hasOwn`. Checked.                                                                                                   | Phase 2  |
| N-07 | No publisher or copyright in the bundle                                    | And no third-party licence notice for the fonts. Checked.                                                                   | Phase 2  |
| N-08 | File dialogs have no parent window                                         | They can open behind the Dashboard. Checked.                                                                                | Phase 2  |
| N-09 | Saving a backup writes in place                                            | A crash mid-write corrupts the old file. Write a temp file, then rename. Checked.                                           | Roadmap  |
| N-10 | Arrow keys between rows                                                    | Up/Down keep the character offset, not the x position; Left/Right don't cross rows. Not re-checked.                         | Roadmap  |
| N-11 | `desktop_notes` isn't pruned when a window is destroyed                    | Harmless. Checked.                                                                                                          | Phase 2  |
| N-12 | The hotkey recorder can't record the current hotkey                        | Not re-checked.                                                                                                             | Phase 2  |

## 8. Fell through: design spec

| #    | Item                              | Notes                                                                                                                        | Decision |
| ---- | --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | -------- |
| D-45 | The dev design page is incomplete | No switch, slider, segmented, kbd, dialog, rows; shows `mage/trash` where DESIGN.md asks for `trash-2`. Checked.             | Phase 2  |
| D-49 | Build drifts from DESIGN.md       | Kbd text `ink-subtle` (spec `ink-muted`), Dialog `p-5` (spec 24px), switch 120 ms (spec 150). Checked.                       | Phase 2  |
| D-50 | DESIGN.md contradicts itself      | The "Exported 12 notes · Show folder" example uses the banned middle dot; off-grid sizes. The toast is now specced. Checked. | Phase 2  |

## 9. Testing

| #    | Item                                    | Notes                                                                                                             | Decision |
| ---- | --------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | -------- |
| T-02 | A DOM test for RowEditor                | Enter, Backspace, Delete, Tab, paste, drop, IME, undo. Would have caught C-18, C-20 and C-21. There's none today. | Phase 2  |
| T-03 | Note page lifecycle test                | Focus after setup, the hand-over between the Dashboard and a window.                                              | Phase 2  |
| T-04 | Capability coverage test                | Every Tauri API a window calls is allowed for it (C-09 slipped through).                                          | Phase 2  |
| T-05 | Watcher detection behind a fake z-order | The part a Windows update would break is untested.                                                                | Phase 2  |
| T-06 | Updater and hotkey fallback tests       |                                                                                                                   | Phase 2  |
