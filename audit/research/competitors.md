# Competitor research: QoL and polish in sticky-notes and quick-capture apps

Researched 2026-11-29 for Stucky Notes 1.0. The question: how do sticky-notes and quick-capture apps handle shortcuts, list editing, undo, search, reminders, tray behaviour, onboarding, backup, appearance and window behaviour, and what should Stucky Notes copy before and after 1.0?

**How to read this**

- Every claim links to its source. Vendor docs, help pages, release notes, app-store listings by the developer, and specs count as primary.
- _(secondary)_ marks a claim that comes only from a review, a forum or Wikipedia. Treat those as lower confidence.
- "Not verified" means I looked and could not confirm it. I did not guess.
- Most pages were read through a fetch tool that summarises them, so wording can differ slightly from the page. Key bindings were checked against the vendor's own shortcut tables.
- "Stucky" means Stucky Notes 1.0 as described in the brief.

---

## 1. Summary

1. **Win+D survival is a real differentiator, and a competitor shipped it only a year ago.** Notezilla turned "keep desktop notes visible on Show Desktop" on by default in 9.0.36 (5 Nov 2025). The releases around it fixed notes jumping off secondary monitors and pinned notes misbehaving with that setting. Zhorn Stickies refuses to do it on principle. Keep Stucky's setting on by default, and use those Notezilla bugs as regression tests. See [3.10](#310-window-behaviour).
2. **There is no single standard for moving a list item.** VS Code uses Alt+Up/Down. Microsoft OneNote and Word use Alt+Shift+Up/Down. Notion uses Ctrl+Shift+Up/Down. Apple Notes uses Ctrl+Cmd+Up/Down, Things uses Cmd+Up/Down, and Google Keep uses Shift+N/P. Alt+Up/Down as the main binding, with Alt+Shift+Up/Down as an alias, covers both the VS Code and the Office habit. See [3.2](#32-list-and-checklist-editing) and [4.1](#41-move-a-list-item-up-or-down).
3. **Moving a parent should carry its sub-tasks, but expect people to also want to move one line.** Obsidian 1.15 (Oct-Nov 2026) made moves and indents carry nested items. Within days, forum users asked for separate "single item" and "with children" commands, and a plugin brought the old behaviour back. See [3.2](#32-list-and-checklist-editing).
4. **Use a modifier key for the shortcut sheet.** Keep and Todoist use `?`, but only when focus is not in a text field. Keep's accessibility page also documents Ctrl+/, and Google Docs uses Ctrl+/. A Stucky note is always in edit mode, so `?` would type a character. Use Ctrl+/. See [3.1](#31-keyboard-shortcuts-and-how-users-find-them) and [4.4](#44-show-the-shortcut-list).
5. **Show shortcuts where the commands are.** Microsoft's Windows guidance says to put accelerators in menu labels and tooltips. Raycast's Action Panel shows each action's shortcut next to it. Things puts the list under Help. For Stucky, that means adding key hints to tray menu items, toolbar tooltips and Settings. See [3.1](#31-keyboard-shortcuts-and-how-users-find-them).
6. **Cross-line undo comes free with one text editor. A per-row editor has to build it.** The Input Events spec makes `beforeinput` events with `historyUndo` and `historyRedo` cancelable. That lets Stucky catch the browser's own undo, including undo from the context menu, and send it to a note-level history stack. See [3.3](#33-undo-and-redo) and [4.5](#45-undo-and-redo).
7. **Bind both redo keys.** Microsoft's guidance, Sticky Notes, OneNote and VS Code use Ctrl+Y. Google Docs uses Ctrl+Shift+Z, and there Ctrl+Y means "repeat last action". Obsidian on Windows accepts both. See [4.5](#45-undo-and-redo).
8. **Undo for destructive actions is the most valuable kind.** Simple Sticky Notes added Undo for deleted, moved and merged notes. Todoist's undo lives in a toast that disappears. In classic Microsoft Sticky Notes, deleting a note is permanent, and a "confirm before deleting" setting is the only protection. See [3.3](#33-undo-and-redo).
9. **Editors built from blocks select whole rows instead of text across elements.** In Notion, Esc selects the current block and Ctrl+Shift+arrows move it. In Things, Shift+Up/Down extends the selection over items. In Todoist, Ctrl+click and Shift+click select tasks. This fits Stucky's one-contenteditable-per-row design better than true text selection across rows. See [3.2](#32-list-and-checklist-editing) and [4.6](#46-select-several-rows-and-line-operations).
10. **Two common answers for what ticking does.** Keep and Apple Notes can sort checked items to the bottom (a setting). Todoist and Microsoft To Do hide completed items. For parents and children: in Simple Sticky Notes 6.9 (Feb 2026), ticking a parent ticks its children. Microsoft To Do keeps steps independent of their parent. See [3.2](#32-list-and-checklist-editing).
11. **Reminders: missing from both default OS apps, standard in Windows sticky apps.** Microsoft Sticky Notes and macOS Stickies document none. Simple Sticky Notes, Zhorn, Notezilla, 7 Sticky Notes and Hott Notes all have alarms. The lightest version is Zhorn's "hide until a date and time", which fits Stucky's visible/hidden model. That is a post-1.0 candidate. See [3.5](#35-reminders-and-due-dates).
12. **Global hotkeys clash.** Todoist's default show/hide hotkey on Windows is Win+Alt+S, the same keys that launch the new Microsoft Sticky Notes. Notezilla moved its defaults to Win-key combos in Nov 2025 to avoid clashes. Todoist's troubleshooting page blames another app holding the shortcut. Tell users clearly when a hotkey fails to register. See [3.6](#36-tray-menu-bar-quit-vs-close-and-global-hotkeys) and [4.7](#47-note-window-and-global-shortcuts).
13. **Text size and fit-to-content are cheap wins.** Classic Microsoft Sticky Notes cannot change the font or text size. Raycast Notes zooms with Ctrl+= / Ctrl+- / Ctrl+0, which matches Microsoft's list of common accelerators. Simple Sticky Notes ("Fit to Content") and Notezilla (Ctrl+E) can resize a note to fit its text. See [3.9](#39-appearance) and [3.10](#310-window-behaviour).
14. **Make onboarding repeatable.** Things creates a tutorial project on first launch and lets you recreate it from the Help menu. The new Microsoft Sticky Notes uses "Quick Tips" cards. Stucky's sample checklist could also teach Tab, Alt+Up/Down and Ctrl+/, and could be recreated from Settings. See [3.7](#37-onboarding-and-first-run).
15. **Stucky's merge-restore is safer than at least one competitor's.** In Simple Sticky Notes, restoring a backup wipes all current notes, including trashed ones. Scheduled automatic backups are the gap worth closing after 1.0. See [3.8](#38-backup-export-import-sync).

---

## 2. Comparison tables

Legend: ✓ = yes, documented. ✗ = documented as absent, or clearly not offered. partial = limited version. ? = not verified. n/a = does not apply to this kind of app. The footnotes after the tables hold the sources for the less obvious cells. Sections 3.1 to 3.10 have the full evidence.

### 2a. Sticky-note apps

| Feature                    | Stucky 1.0                                      | MS Sticky Notes (classic)                                                     | MS Sticky Notes (new, in OneNote)               | Simple Sticky Notes                               | Stickies (Zhorn)                                            | Notezilla                                          | macOS Stickies                                   | Google Keep (web)                                         |
| -------------------------- | ----------------------------------------------- | ----------------------------------------------------------------------------- | ----------------------------------------------- | ------------------------------------------------- | ----------------------------------------------------------- | -------------------------------------------------- | ------------------------------------------------ | --------------------------------------------------------- |
| Move item up/down shortcut | ✗ (planned)                                     | ✗ [^ms-keys]                                                                  | ?                                               | ?                                                 | ? (Alt+arrows move the _window_) [^zh-alt]                  | ✗ (manual "Sort by status") [^nz-rel]              | ✗                                                | partial: Shift+N/P outside edit fields, drag [^keep-keys] |
| Shortcut help              | ✗ (planned)                                     | partial: web page only [^ms-keys]                                             | ?                                               | partial: help page lists only Alt+X               | ?                                                           | partial: web help, hotkeys tab                     | partial: menus                                   | ✓ `?` and Ctrl+/ [^keep-keys]                             |
| Cross-line undo            | ✗ (per-row browser undo)                        | ✓ Ctrl+Z / Ctrl+Y (one text field); deleting a note cannot be undone [^ms-ts] | ?                                               | ✓ app-level undo for delete, move, merge [^ssn-v] | ?                                                           | ?                                                  | ?                                                | ✓ in open editor; plus version history [^keep-undo]       |
| Rich text                  | ✗                                               | ✓ B/I/U/S, bullets, pictures                                                  | partial: images, screenshots; text formatting ? | ✓                                                 | ✓ styles, images                                            | ✓ rich + Markdown editor                           | ✓ fonts, lists, images                           | ✓ B/I/U, H1/H2, images                                    |
| Reminders                  | ✗                                               | ✗ none documented                                                             | ✗ none documented                               | ✓ alarms, repeat, snooze                          | ✓ alarms, sleep until, recurring                            | ✓ Ctrl+R                                           | ✗ none documented                                | ✓ date, time, repeat                                      |
| Search                     | ✓ Dashboard                                     | ✓ Ctrl+F in notes list                                                        | ✓ (highlights matches) _(secondary)_            | ✓ Find & Replace, Ctrl+F in Explorer              | ✓ Manage window, tags                                       | ✓ F3, Alt+F3, Ctrl+F                               | ✓ one note or all, replace                       | ✓ `/`                                                     |
| Hide completed             | ✗                                               | n/a (no checklists)                                                           | n/a                                             | ?                                                 | ?                                                           | partial: manual sort                               | n/a (bullets only)                               | partial: checked to bottom (setting)                      |
| Roll-up / collapse         | ✗                                               | ?                                                                             | ?                                               | ? ("MinMax Note" in 2.0)                          | ✓ double-click title (opt-in)                               | ✓ Ctrl+O                                           | ✓ double-click title bar                         | n/a                                                       |
| Opacity                    | ✓ (solid on hover/focus)                        | ?                                                                             | ?                                               | ✓ with live preview                               | ✓                                                           | ✓ including fully transparent                      | ✓ Translucent                                    | n/a                                                       |
| Win+D behaviour            | ✓ survives (setting, on)                        | ?                                                                             | ?                                               | ?                                                 | ✗ by design; suggests Win+M [^zh-wind]                      | ✓ setting; on by default since Nov 2025 [^nz-wind] | n/a                                              | n/a                                                       |
| Always on top              | ✓ (pinned layer)                                | ✗ [^ms-top]                                                                   | ✓ pin icon (Sep 2024)                           | ✓ (since 1.2)                                     | ✓                                                           | ✓ Ctrl+Q                                           | ✓ Float on Top                                   | n/a                                                       |
| Sync / backup              | partial: JSON backup + merge-restore, MD export | ✓ sync via Microsoft account (stored in Outlook)                              | ✓ sync (sign-in)                                | partial: backup/restore; restore replaces all     | partial: one SQLite file, backup/restore, send over network | ✓ sync across PCs and phones                       | partial: import/export text, Export All to Notes | ✓ cloud                                                   |
| Tray                       | ✓                                               | ✗ taskbar icon; right-click for New note                                      | partial: taskbar, Win+Alt+S, dock               | ✓ double-click = new note                         | ✓ tray menu incl. Rescue Offscreen                          | ✓ configurable click action                        | partial: notes show only while app runs          | n/a                                                       |
| Onboarding                 | ✓ welcome + sample checklist                    | ?                                                                             | ✓ Quick Tips cards                              | ?                                                 | ?                                                           | ?                                                  | ?                                                | ?                                                         |

7 Sticky Notes and Hott Notes are not in the table. I found only old reviews (2012-2013) for them and no maintained vendor pages. They are covered briefly in section 3.

### 2b. Adjacent apps (task managers, quick capture, editors)

| Feature                    | MS To Do                | Todoist                                  | Things 3 (Mac)                       | Raycast Notes                              | Tot (Mac)                     | Apple Notes (Mac)            | Obsidian                                                                    | VS Code                      |
| -------------------------- | ----------------------- | ---------------------------------------- | ------------------------------------ | ------------------------------------------ | ----------------------------- | ---------------------------- | --------------------------------------------------------------------------- | ---------------------------- |
| Move item up/down shortcut | ✗ none documented       | ✗ drag only; Ctrl+Up/Down _moves focus_  | ✓ Cmd+Up/Down; Opt+Cmd to top/bottom | partial: Action Panel command, drag handle | ✗ not listed                  | ✓ Ctrl+Cmd+Up/Down           | partial: command, no default hotkey documented; carries children since 1.15 | ✓ Alt+Up/Down                |
| Shortcut help              | partial: web page       | ✓ `?`                                    | ✓ Help > Keyboard Shortcuts          | ✓ Action Panel shows shortcuts             | partial: menus                | partial: menus + guide       | partial: Settings > Hotkeys                                                 | ✓ Ctrl+K Ctrl+S editor + PDF |
| Cross-line undo            | ?                       | partial: only while the Undo toast shows | ?                                    | ?                                          | ✓ ⌘Z / ⇧⌘Z                    | ?                            | ✓ Ctrl+Z; Ctrl+Shift+Z or Ctrl+Y                                            | ✓ Ctrl+Z / Ctrl+Y            |
| Rich text                  | ?                       | ?                                        | partial: Markdown task syntax        | ✓ Markdown                                 | ✓ bold, italic, smart bullets | ✓                            | ✓ Markdown                                                                  | n/a                          |
| Reminders                  | ✓ due dates + reminders | ✓ dates (T)                              | ?                                    | ?                                          | ?                             | n/a                          | n/a                                                                         | n/a                          |
| Search                     | ✓ Ctrl+F                | ✓ `/`, Ctrl+K                            | ✓ Cmd+F or just type                 | ✓ Ctrl+P, Search Notes                     | ?                             | ✓ Opt+Cmd+F                  | ?                                                                           | n/a                          |
| Hide completed             | ✓ _(secondary)_         | ✓ hidden by default                      | ?                                    | ?                                          | n/a                           | partial: auto-sort to bottom | n/a                                                                         | n/a                          |
| Always on top              | ?                       | ✓ Ctrl+F11 (Windows)                     | ?                                    | ✓ (designed to float above windows)        | ?                             | n/a                          | n/a                                                                         | n/a                          |
| Sync / backup              | ✓ sync                  | ✓ sync                                   | ?                                    | partial: export MD/HTML; Cloud Sync is Pro | partial: Save/Restore Backup  | ✓ iCloud                     | n/a                                                                         | n/a                          |
| Tray / menu bar            | ?                       | ✓ keeps running in tray                  | ?                                    | ✓ optional menu-bar toggle                 | ?                             | n/a                          | n/a                                                                         | n/a                          |
| Onboarding                 | ?                       | ?                                        | ✓ tutorial project, recreatable      | ?                                          | ?                             | ?                            | ?                                                                           | ?                            |

Roll-up, opacity and Win+D are left out of table 2b because they do not apply to these apps.

[^ms-keys]: Microsoft's list has no move-item shortcut and no in-app shortcut sheet. [Keyboard shortcuts for Sticky Notes](https://support.microsoft.com/en-US/accessibility/windows/stickynotes/keyboard-shortcuts-for-sticky-notes)

[^zh-alt]: Zhorn KB00016: with a note focused, Alt plus the arrow keys moves the note window. [KB00016](https://www.zhornsoftware.co.uk/support/kb.pl?q=00016)

[^nz-rel]: Notezilla 9.0.37 renamed "Sort checklist" to "Sort by status". [Notezilla release notes](https://www.conceptworld.com/Notezilla/ReleaseNotes)

[^keep-keys]: [Keep keyboard shortcuts](https://support.google.com/keep/answer/12862970?hl=en) (`?`, Shift+N/P, Ctrl+] / Ctrl+[) and [Keep with a screen reader](https://support.google.com/keep/answer/16914649) (Ctrl+/; single-key shortcuts only work outside edit fields).

[^ms-ts]: "Note deletion is permanent. It cannot be undone." [Troubleshoot Sticky Notes](https://support.microsoft.com/en-us/windows/apps/stickynotes/troubleshoot-sticky-notes)

[^ssn-v]: Undo for deleted notes (4.3), moved notes (4.8) and merges (5.5). [Version history](https://www.simplestickynotes.com/simple-sticky-notes-version-history)

[^keep-undo]: [Create or edit a note](https://support.google.com/keep/answer/2888246?hl=en) (Undo/Redo buttons) and [Version history](https://support.google.com/keep/answer/13820887) (web only, text only, download to recover).

[^zh-wind]: [KB00008](https://www.zhornsoftware.co.uk/support/kb.pl?q=00008)

[^nz-wind]: Setting "Hide notes on Show Desktop (Win+D)" ([General tab](https://www.conceptworld.com/Notezilla/HelpTopic/Settings-General-Tab)). The default changed in 9.0.36 (5 Nov 2025) ([release notes](https://www.conceptworld.com/Notezilla/ReleaseNotes)). The help page still describes the old default.

[^ms-top]: "You cannot currently have Sticky Notes stay on top of other applications." [Get started with Sticky Notes](https://support.microsoft.com/en-US/Windows/Apps/StickyNotes/get-started-with-sticky-notes)

---

## 3. Evidence by topic

### 3.1 Keyboard shortcuts and how users find them

**Microsoft Sticky Notes (classic).** Microsoft documents about 30 shortcuts ([source](https://support.microsoft.com/en-US/accessibility/windows/stickynotes/keyboard-shortcuts-for-sticky-notes)):

- Notes: Ctrl+N new note, Ctrl+W close note, Ctrl+D delete note, Ctrl+H go to the notes list, Ctrl+Tab and Ctrl+Shift+Tab cycle through open notes and the list.
- Search: Ctrl+F (from the list), Esc clears the search.
- Editing: Ctrl+Z / Ctrl+Y.
- Formatting: Ctrl+B/I/U, Ctrl+T strikethrough, Ctrl+Shift+L bulleted list.
- Alt+F4 closes the app.

The only place to find these is the web page. The page does not say whether it covers the classic app, the new app, or both.

**Microsoft Sticky Notes (new, in OneNote).** Win+Alt+S launches it from anywhere ([Insider blog, Feb 2024, updated Aug 2024](https://techcommunity.microsoft.com/blog/microsoft365insiderblog/introducing-the-new-sticky-notes-app-on-windows/4223819)). I found no shortcut list for the new app (not verified).

**Simple Sticky Notes.** The help page mentions only Alt+X, which opens the Explorer ([help](https://www.simplestickynotes.com/help)). Hotkeys have been customisable since 2.0 (2012), a Windows-key option came in 2.5.1, and Ctrl+F in the Explorer came in 4.8 ([version history](https://www.simplestickynotes.com/simple-sticky-notes-version-history)).

**Stickies (Zhorn).** Hotkeys can be turned on or off one at a time (10.0a). Tapping Ctrl twice opens a "Favourite Friends" menu, which can be disabled since 10.2a (Jan 2025) ([versions](https://www.zhornsoftware.co.uk/stickies/versions.html)). With a note focused, Alt+arrow keys move the note window and Ctrl+D closes it ([KB00016](https://www.zhornsoftware.co.uk/support/kb.pl?q=00016)).

**Notezilla.** Notezilla has the largest documented set among the sticky apps ([shortcuts](https://conceptworld.com/Notezilla/HelpTopic/Keyboard-Shortcuts-Hotkeys)):

- Global: Ctrl+Shift+U makes a new desktop note at the mouse position (the same idea as Stucky's hotkey). Ctrl+Shift+B brings desktop notes to the front.
- Per note: Ctrl+Q on top, Ctrl+R reminder, Ctrl+O roll up, Ctrl+H hide, Ctrl+W stick to a window, Ctrl+D delete, Ctrl+Tab next note, Ctrl+F find, F2 edit title, Ctrl+E fit size to content.
- Formatting: Ctrl+K strikethrough, Ctrl+Shift+L bullets, Ctrl+Shift+V paste as plain text, Ctrl+Alt+D insert date and time, F7 spelling.
- One clash: Ctrl+I is italic in a note but "invert selection" in the Notes Browser.

Global hotkeys are changed in Settings > Hotkeys ([hotkeys tab](https://www.conceptworld.com/Notezilla/HelpTopic/Settings-Hotkeys-Tab)). Since 9.0.37 (18 Nov 2025), the default hotkeys use the Win key as a modifier to avoid clashes with other apps ([release notes](https://www.conceptworld.com/Notezilla/ReleaseNotes)). The help page's Ctrl+Shift+U may be older than that change (not verified).

**macOS Stickies.** Apple's guide documents menu commands, not keys: Window > Float on Top and Window > Translucent. For lists, Option-Tab starts one and Tab / Shift-Tab change the level ([Stickies guide](https://support.apple.com/en-mk/guide/stickies/stk34871/10.1/mac/10.13)). ⌥⌘F (float) and ⌥⌘T (translucent) come from [Wikipedia](<https://en.wikipedia.org/wiki/Stickies_(Apple)>) _(secondary)_. Users find shortcuts in the menus.

**Google Keep.** Keep has a full shortcut article. `?` shows shortcut help, j/k move between notes, Shift+J/K move a note, n/p move between list items, Shift+N/P move a list item, and Ctrl+Shift+8 turns checkboxes on or off for a note ([shortcuts](https://support.google.com/keep/answer/12862970?hl=en)). The accessibility article gives **Ctrl+/** for the shortcut list. It also says the single-key shortcuts only work when focus is not in an edit field ([screen reader help](https://support.google.com/keep/answer/16914649)).

**Microsoft To Do.** Eight shortcuts are documented for Windows: Ctrl+N, Ctrl+L, Ctrl+T, Ctrl+D (complete), Ctrl+F, Ctrl+V, Ctrl+R (sync), Ctrl+1 ([source](https://support.microsoft.com/en-us/todo/using-keyboard-shortcuts-in-microsoft-to-do)).

**Todoist.** Todoist documents a large set ([shortcuts](https://todoist.com/help/articles/use-keyboard-shortcuts-in-todoist-Wyovn2)):

- `?` shows the list. Ctrl+K opens Quick Find.
- Global on Windows: Ctrl+Space Quick Add, Win+Alt+S show or hide Todoist, Ctrl+F11 float the window on top.

**Things 3.** Help > Keyboard Shortcuts opens the list ([shortcuts](https://culturedcode.com/things/support/articles/2785159/)).

**Raycast Notes.** The Action Panel (Ctrl+K on Windows) lists each action along with its shortcut ([launch post, Nov 2024](https://www.raycast.com/blog/raycast-notes); [manual](https://manual.raycast.com/notes)). On Windows, Ctrl and Alt stand in for ⌘ and ⌥.

**Tot.** Most shortcuts appear in the menus. Users remap them through macOS App Shortcuts, and on iPad they hold Cmd to see them ([Tot shortcuts](https://iconfactory.happyfox.com/kb/article/6-tot-keyboard-shortcuts)).

**VS Code.** The Keyboard Shortcuts editor (Ctrl+K Ctrl+S) lists every command and can be filtered by the keys you press. Help > Keyboard Shortcut Reference opens a printable PDF ([keybindings docs](https://code.visualstudio.com/docs/configure/keybindings)). F1 opens the Command Palette, not help ([default keybindings](https://code.visualstudio.com/docs/reference/default-keybindings)).

**Microsoft's Windows guidance.** Microsoft recommends documenting accelerators in menu item labels or tooltips. WinUI shows them in tooltips by default. Its table of common accelerators has no help key and no shortcut-sheet key ([Keyboard accelerators](https://learn.microsoft.com/en-us/windows/apps/design/input/keyboard-accelerators)).

**Google Docs.** Ctrl+/ opens the shortcut list on Windows ([Docs shortcuts](https://support.google.com/docs/answer/179738?hl=en)).

**What this means for Stucky.** A sticky-notes app does not need a big shortcut system. The three patterns that keep showing up are:

1. one modifier chord that opens a sheet (Ctrl+/),
2. the same list in the help or settings area (Things, VS Code),
3. shortcut hints in menus and tooltips (Windows guidance, Raycast).

Single-key `?` only works in apps that have a non-editing mode. Stucky has none.

### 3.2 List and checklist editing

**Microsoft Sticky Notes (classic).** Bulleted lists only (Ctrl+Shift+L). No checklist and no move shortcut are documented ([shortcuts](https://support.microsoft.com/en-US/accessibility/windows/stickynotes/keyboard-shortcuts-for-sticky-notes)).

**Simple Sticky Notes.**

- Checklists came in 6.4 (Mar 2024). You insert one from the right-click menu ([help](https://www.simplestickynotes.com/help)).
- 6.9 (22 Feb 2026): ticking a parent checkbox now ticks or unticks its indented children, and Tab and Backspace indent and outdent checkboxes more reliably ([version history](https://www.simplestickynotes.com/simple-sticky-notes-version-history)).

**Stickies (Zhorn).** Alt-C inserts a checkbox (7.0b), and there is a checkbox spacing option (10.0a) ([versions](https://www.zhornsoftware.co.uk/stickies/versions.html)).

**Notezilla** ([release notes](https://www.conceptworld.com/Notezilla/ReleaseNotes)):

- Multi-level checklists improved in 9.0.20.
- Since 9.0.32 you can tick a box without entering edit mode.
- 9.0.37 renamed "Sort checklist" to "Sort by status". That is a manual command that puts unfinished items first.
- I found no automatic move-to-bottom. A vendor Q&A thread on the topic would not load (not verified).

**macOS Stickies.** Bullet lists only. Option-Tab starts a list, pressing Return twice ends it, Tab / Shift-Tab change the level, and Control-click changes the bullet style ([guide](https://support.apple.com/en-mk/guide/stickies/stk34871/10.1/mac/10.13)).

**Google Keep.**

- Reorder by dragging the handle. Drag right to indent and left to outdent. The first item cannot be indented ([Make a list](https://support.google.com/keep/answer/6395451?hl=en)).
- Keys: Ctrl+] / Ctrl+[ indent and outdent, and Shift+N/P move an item ([shortcuts](https://support.google.com/keep/answer/12862970?hl=en)).
- A setting decides whether new items and checked items go to the top or the bottom ([list settings](https://support.google.com/keep/answer/6358550?hl=en)).
- A 2018 report says ticking a main task ticks its sub-tasks, a ticked sub-task moves alone to the checked section, and moving a parent moves its sub-tasks with it ([9to5Google](https://9to5google.com/2018/06/08/google-keep-subtasks/)) _(secondary, may be dated)_.

**Microsoft To Do.** Each task shows how many of its steps are done. Steps keep their own state when the parent task is ticked or unticked ([What's new](https://support.microsoft.com/en-us/todo/what-s-new-in-microsoft-to-do)). "Hide completed tasks" is in the list menu ([Windows Report](https://windowsreport.com/microsoft-to-do-hide-completed-tasks/)) _(secondary)_.

**Todoist.**

- Ctrl+] / Ctrl+[ indent and outdent. Sub-tasks go four levels deep and can be dragged. Shift+E shows or hides them, and completed sub-tasks are hidden by default ([sub-tasks](https://www.todoist.com/help/todoist/features/use-sub-tasks-in-todoist-kMamDo)).
- Completed tasks leave the active list. Display > Completed tasks shows them at the bottom ([completed tasks](https://todoist.com/help/articles/view-completed-tasks-in-todoist-J19h2s)).
- No reorder shortcut is documented. Ctrl+Up/Down while editing moves focus to the next task. Multi-select uses X, Ctrl+click or Shift+click ([shortcuts](https://todoist.com/help/articles/use-keyboard-shortcuts-in-todoist-Wyovn2)).

**Things 3** ([shortcuts](https://culturedcode.com/things/support/articles/2785159/)):

- Cmd+Up/Down move the selected item. Opt+Cmd+Up/Down move it to the top or bottom.
- Shift+Up/Down extend the selection, and Opt+Shift+Up/Down extend it to the end of the list.
- Shift+Cmd+C adds a checklist to a to-do. Cmd+K completes.
- Not verified: whether Cmd+Up/Down also works on checklist items inside a to-do.

**Raycast Notes** ([manual](https://manual.raycast.com/notes); [Markdown table](https://manual.raycast.com/notes.md)):

- Tasks are Markdown `[ ]` and `[x]`. Ctrl+Enter toggles a task, and Ctrl+Shift+9 makes a task list.
- To move an item, use "Move List Item Up/Down" in the Action Panel, or drag the handle. Esc cancels a drag. There is no dedicated shortcut.

**Tot.** ⌃8 / ⌘8 work with smart bullets, and ⌘[ / ⌘] shift a line left or right ([Tot shortcuts](https://iconfactory.happyfox.com/kb/article/6-tot-keyboard-shortcuts)).

**Apple Notes (Mac).**

- Keys: Shift-Cmd-L makes a checklist, Shift-Cmd-U ticks an item, Ctrl-Cmd-Up/Down move an item, Cmd-] or Tab indents, Cmd-[ or Shift-Tab outdents ([shortcuts](https://support.apple.com/en-ca/guide/notes/apd46c25187e/4.13/mac/27)).
- The "Automatically sort checked items" setting moves ticked items to the bottom.
- Format > More > Check All / Uncheck All. Cmd-click on any item toggles them all.
- Selecting several paragraphs and clicking Checklist turns each paragraph into an item ([lists](https://support.apple.com/en-ca/guide/notes/apd93c815aa0/4.13/mac/27)).

**Obsidian** (only for list editing):

- "Move line up" and "Move line down" exist as commands. The editing-shortcuts page lists no default hotkey for them ([editing shortcuts](https://obsidian.md/help/editing-shortcuts)).
- 1.15 (22 Oct / 2 Nov 2026): with Smart lists on, indenting, outdenting and moving an item also carry the items nested under it. Enter at the end of a parent adds a first child.
- 1.15.1 (3 Nov for supporters, 12 Nov for everyone): an item can no longer be indented more than one level deeper than the item above. Moving or indenting with text selected no longer drags nested items ([changelog](https://obsidian.md/changelog/)).
- Pushback: forum users asked for separate single-item and with-children commands ([forum](https://forum.obsidian.md/t/separate-commands-for-moving-indenting-a-single-list-item-vs-all-of-its-children-or-add-toggle-to-change-the-behavior/121647)) _(secondary)_, and a plugin restores the line moves from before 1.15 ([Classic Line Moves](https://community.obsidian.md/plugins/classic-line-moves)).

**VS Code** (for Alt+Up/Down semantics). On Windows ([default keybindings](https://code.visualstudio.com/docs/reference/default-keybindings)):

- Alt+Up/Down = Move Line Up/Down. Shift+Alt+Up/Down = copy line up or down.
- Ctrl+Shift+K deletes the line. Ctrl+X with nothing selected cuts the line. Ctrl+] / Ctrl+[ indent and outdent. Ctrl+Alt+Up/Down add a cursor.
- The command IDs are plural (`moveLinesUpAction`), which suggests every line touched by the selection moves. That is my inference, not stated on the page.

**Notion** (added because, like Stucky, it is built from blocks). Esc selects the block you are in. Ctrl+Shift+arrow keys move the selected block. Tab and Shift+Tab nest and un-nest. Ctrl+Enter ticks a to-do. Ctrl+D duplicates ([Notion shortcuts](https://www.notion.com/help/keyboard-shortcuts)).

**OneNote** (the Windows Office habit). Alt+Shift+Up/Down move the selected paragraphs. Alt+Shift+Right/Left indent and outdent, and Tab / Shift+Tab work at the start of a line. Ctrl+1 applies the To Do tag ([OneNote shortcuts](https://support.microsoft.com/en-gb/accessibility/onenote/keyboard-shortcuts-in-onenote)).

### 3.3 Undo and redo

- **MS Sticky Notes (classic).** Ctrl+Z / Ctrl+Y ([shortcuts](https://support.microsoft.com/en-US/accessibility/windows/stickynotes/keyboard-shortcuts-for-sticky-notes)). Deleting a note is permanent. The fix Microsoft offers is a "Confirm before deleting" setting ([troubleshoot](https://support.microsoft.com/en-us/windows/apps/stickynotes/troubleshoot-sticky-notes)).
- **Simple Sticky Notes.** App-level Undo for deleted notes (4.3, 2018), moved notes (4.8, 2019) and merged notes (5.5, 2022) ([version history](https://www.simplestickynotes.com/simple-sticky-notes-version-history)).
- **Zhorn.** Undo levels for image notes are configurable (8.0a). Text undo is not documented ([versions](https://www.zhornsoftware.co.uk/stickies/versions.html)).
- **Notezilla.** No undo is documented (not verified).
- **Google Keep.**
  - Undo and Redo buttons while editing a note ([edit a note](https://support.google.com/keep/answer/2888246?hl=en)).
  - One report says the undo history is lost once the note is closed ([Alphr](https://www.alphr.com/google-keep-undo-edit-how/)) _(secondary)_.
  - Version history works on the web only and covers text only. You download an older version as a text file and paste it back. There is no one-click restore ([version history](https://support.google.com/keep/answer/13820887)).
- **Todoist.** Ctrl+Z works only while the confirmation toast with the Undo button is on screen, including after a drag ([shortcuts](https://todoist.com/help/articles/use-keyboard-shortcuts-in-todoist-Wyovn2)).
- **Tot.** ⌘Z / ⇧⌘Z ([Tot shortcuts](https://iconfactory.happyfox.com/kb/article/6-tot-keyboard-shortcuts)).
- **Obsidian.** Ctrl+Z. Redo is Ctrl+Shift+Z **or** Ctrl+Y on Windows ([editing shortcuts](https://obsidian.md/help/editing-shortcuts)).
- **VS Code.** Ctrl+Z / Ctrl+Y, plus Ctrl+U to undo the last cursor move ([default keybindings](https://code.visualstudio.com/docs/reference/default-keybindings)).
- **Google Docs.** Redo is Ctrl+Shift+Z. Ctrl+Y means "repeat last action" ([Docs shortcuts](https://support.google.com/docs/answer/179738?hl=en)).
- **Microsoft guidance.** Undo Ctrl+Z and Redo Ctrl+Y. "Delete with undo" is Del or Ctrl+D, and "delete without undo" is Shift+Del ([Keyboard accelerators](https://learn.microsoft.com/en-us/windows/apps/design/input/keyboard-accelerators)).
- **Web platform.** The Input Events spec defines the `inputType` values `historyUndo` and `historyRedo`, and their `beforeinput` events can be cancelled ([Input Events Level 2](https://w3c.github.io/input-events/)).

**What this means for Stucky.** Every competitor that offers cross-line undo gets it from a single editing surface. Stucky's one-row-per-element design cannot get it that way. The workable route has three parts:

1. Keep one undo stack per note in the app.
2. Cancel `beforeinput` events of type `historyUndo` and `historyRedo`, and handle Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z yourself.
3. Record structural operations on that stack: split on Enter, merge on Backspace, indent, move, tick, cut line, delete row.

Simple Sticky Notes shows that undo for whole-note actions (delete, move) matters as much as undo for text.

### 3.4 Search

- **MS Sticky Notes (classic).** Ctrl+F searches from the notes list, and Esc clears ([shortcuts](https://support.microsoft.com/en-US/accessibility/windows/stickynotes/keyboard-shortcuts-for-sticky-notes)). The list filters as you type ([get started](https://support.microsoft.com/en-US/Windows/Apps/StickyNotes/get-started-with-sticky-notes)). The list is newest-first and cannot be sorted ([troubleshoot](https://support.microsoft.com/en-us/windows/apps/stickynotes/troubleshoot-sticky-notes)).
- **MS Sticky Notes (new).** Searches all notes and highlights matches ([Guiding Tech, updated Mar 2026](https://www.guidingtech.com/new-sticky-notes-vs-old-sticky-notes-whats-the-difference/)) _(secondary)_.
- **Simple Sticky Notes.** Find & Replace (redesigned in 6.0), Ctrl+F in the Explorer (4.8), search inside locked notes (6.6), Find Previous (6.7) ([version history](https://www.simplestickynotes.com/simple-sticky-notes-version-history)).
- **Zhorn.** The Manage window searches, including by tag (tag search fixed in 10.1b) ([versions](https://www.zhornsoftware.co.uk/stickies/versions.html)).
- **Notezilla.** Ctrl+F finds text in a note. In the Notes Browser, F3 searches and Alt+F3 filters as you type ([shortcuts](https://conceptworld.com/Notezilla/HelpTopic/Keyboard-Shortcuts-Hotkeys)).
- **macOS Stickies.** Find in the current note or in all notes, with an Ignore Case option (on by default), and Replace ([guide](https://support.apple.com/en-ca/guide/stickies/welcome/10.3/mac/26)).
- **Google Keep.** `/` searches ([shortcuts](https://support.google.com/keep/answer/12862970?hl=en)).
- **Todoist.** `/` or F searches, and Ctrl+K opens Quick Find ([shortcuts](https://todoist.com/help/articles/use-keyboard-shortcuts-in-todoist-Wyovn2)).
- **Things.** Cmd+F, or just start typing ([shortcuts](https://culturedcode.com/things/support/articles/2785159/)).
- **Raycast Notes.** Ctrl+P browses notes. A root "Search Notes" command searches titles and content ([manual](https://manual.raycast.com/notes)).
- **Apple Notes.** Option-Cmd-F searches all notes ([shortcuts](https://support.apple.com/en-ca/guide/notes/apd46c25187e/4.13/mac/27)).
- **Microsoft To Do.** Ctrl+F ([shortcuts](https://support.microsoft.com/en-us/todo/using-keyboard-shortcuts-in-microsoft-to-do)).

**What this means for Stucky.** The Dashboard search already matches the common pattern. Smaller additions that recur:

- Ctrl+F inside a note (Notezilla, Stickies).
- Esc clears the search (MS Sticky Notes).
- Typing anywhere in the Dashboard starts a search (Things).

### 3.5 Reminders and due dates

- **MS Sticky Notes (classic and new).** No reminders are documented on the support pages or in the launch and update posts ([get started](https://support.microsoft.com/en-US/Windows/Apps/StickyNotes/get-started-with-sticky-notes); [Sep 2024 update](https://techcommunity.microsoft.com/blog/microsoft_365blog/onenote%E2%80%99s-new-sticky-notes-feature-for-windows-receives-update/4240339)).
- **Simple Sticky Notes.** Alarms (2.0, 2012), repeat modes (2.2), daily alarms (4.0), snooze (5.0, 2021) ([version history](https://www.simplestickynotes.com/simple-sticky-notes-version-history)).
- **Zhorn.** A note can stay hidden until a set date and time, or come back daily, weekly or monthly. Alarms exist as well ([Stickies home](https://www.zhornsoftware.co.uk/stickies/)). Recurring notes appear in a calendar ([versions](https://www.zhornsoftware.co.uk/stickies/versions.html)).
- **Notezilla.**
  - Ctrl+R sets a reminder ([shortcuts](https://conceptworld.com/Notezilla/HelpTopic/Keyboard-Shortcuts-Hotkeys)).
  - The reminder popup became resizable (9.0.29) and gained "Dismiss & remove from desktop" (9.0.32), "Dismiss & stick to desktop" for hidden notes (9.0.41, May 2026), and cycling through notes (9.0.43).
  - Accidental dismissal while working in other apps was reduced (9.0.19) ([release notes](https://www.conceptworld.com/Notezilla/ReleaseNotes)).
- **7 Sticky Notes.** Alarms ([MakeUseOf, 2013](https://www.makeuseof.com/tag/7-sticky-notes-the-most-full-featured-sticky-notes-program-windows/)) _(secondary)_.
- **Hott Notes.** By default an alarm brings the note into focus, shakes it and plays a sound ([MakeUseOf, 2012](https://www.makeuseof.com/tag/bring-sticky-notes-deskop-hott-notes-windows/)) _(secondary)_.
- **macOS Stickies.** None in Apple's guide ([guide](https://support.apple.com/en-ca/guide/stickies/welcome/10.3/mac/26)).
- **Google Keep.** Date, time and repeat. The notification fires again 24 hours later. Reminders show in Google Tasks and Calendar, and you can change the default morning, afternoon and evening times ([reminders](https://support.google.com/keep/answer/3187168?hl=en)).
- **Todoist** has T / Shift+T to set or clear a date ([shortcuts](https://todoist.com/help/articles/use-keyboard-shortcuts-in-todoist-Wyovn2)). **Microsoft To Do** has a help article on due dates and reminders ([tips](https://support.microsoft.com/en-us/office/tips-tricks-for-microsoft-to-do-a-6b98b37-5b16-496e-838f-9462a05984f4)). **Raycast Notes** and **Tot** document no reminders.

**What this means for Stucky.** Reminders are table stakes for third-party Windows sticky apps, and absent from both OS defaults, so leaving them out of 1.0 is defensible. The cheapest version that fits Stucky's model is Zhorn's: hide a note now and show it again at a set time. Notezilla's "Dismiss & stick to desktop" shows the same idea from the other direction: the reminder ends with the note on the desktop.

### 3.6 Tray, menu bar, quit vs close, and global hotkeys

- **MS Sticky Notes (classic).** No tray icon is documented. Right-clicking the taskbar icon offers "New note" ([get started](https://support.microsoft.com/en-US/Windows/Apps/StickyNotes/get-started-with-sticky-notes)). Closing a note with X does not delete it; the note stays in the notes list ([troubleshoot](https://support.microsoft.com/en-us/windows/apps/stickynotes/troubleshoot-sticky-notes)). Alt+F4 closes the app ([shortcuts](https://support.microsoft.com/en-US/accessibility/windows/stickynotes/keyboard-shortcuts-for-sticky-notes)).
- **MS Sticky Notes (new).**
  - Win+Alt+S launches it, it can be pinned to the taskbar, and it can be docked to the side of the desktop ([Insider blog](https://techcommunity.microsoft.com/blog/microsoft365insiderblog/introducing-the-new-sticky-notes-app-on-windows/4223819)).
  - The Sep 2024 update added a Start menu entry, always-on-top pinning and "Copy Note" ([update](https://techcommunity.microsoft.com/blog/microsoft_365blog/onenote%E2%80%99s-new-sticky-notes-feature-for-windows-receives-update/4240339)).
- **Simple Sticky Notes.** Double-clicking the tray icon makes a new note ([screenshots](https://www.simplestickynotes.com/screenshots)). A single click shows all notes (2.3), and "New Notebook" was added to the tray menu in 6.7 ([version history](https://www.simplestickynotes.com/simple-sticky-notes-version-history)). Settings open from the tray menu ([help](https://www.simplestickynotes.com/help)).
- **Zhorn.** Options are opened from the tray icon ([KB00005](https://www.zhornsoftware.co.uk/support/kb.pl?q=00005)). The tray menu also has "Rescue Offscreen" ([KB00016](https://www.zhornsoftware.co.uk/support/kb.pl?q=00016)).
- **Notezilla.**
  - You choose what a single or double click on the taskbar icon does. An optional extra taskbar button brings desktop notes to the front ([General tab](https://www.conceptworld.com/Notezilla/HelpTopic/Settings-General-Tab)).
  - 9.0.43 (Aug 2026) added a "Desktop Notes" option when you hover over the app's taskbar icon ([release notes](https://www.conceptworld.com/Notezilla/ReleaseNotes)).
- **macOS Stickies.** Notes appear on the desktop only while the app is running ([guide](https://support.apple.com/en-ca/guide/stickies/welcome/10.3/mac/26)). Quitting the app hides every note.
- **Todoist (Windows).** Closing the window does not stop the app. You quit from the tray icon. If the Quick Add hotkey does nothing, another app may hold the same keys ([troubleshooting](https://www.todoist.com/help/todoist/troubleshooting/troubleshoot-quick-add-issues-with-the-todoist-desktop-apps-KRZBCdvWO)).
- **Raycast Notes.** An optional menu-bar button shows or hides the Notes window. The suggested hotkey is Alt+N ([manual](https://manual.raycast.com/notes)). Notes reached Raycast for Windows in 0.46 (19 Feb 2026), free and unlimited during the beta ([changelog](https://www.raycast.com/changelog/windows/0-46.md)).

**Global hotkey clashes, by the vendors' own documentation:**

- Todoist's Windows show/hide default, Win+Alt+S ([Todoist](https://todoist.com/help/articles/use-keyboard-shortcuts-in-todoist-Wyovn2)), is the same as the new Sticky Notes launcher ([Microsoft](https://techcommunity.microsoft.com/blog/microsoft365insiderblog/introducing-the-new-sticky-notes-app-on-windows/4223819)).
- Notezilla moved to Win-key defaults to avoid clashes (9.0.37) ([release notes](https://www.conceptworld.com/Notezilla/ReleaseNotes)).
- Notezilla's hotkey page tells users to pick keys no other program uses ([hotkeys tab](https://www.conceptworld.com/Notezilla/HelpTopic/Settings-Hotkeys-Tab)).

Not verified, but worth testing for Stucky's Ctrl+Alt+N: on layouts with an AltGr key, Windows treats AltGr as Ctrl+Alt. If AltGr+N types a letter on some layout (Polish ń, for example), a global Ctrl+Alt+N hotkey could swallow it.

### 3.7 Onboarding and first run

- **MS Sticky Notes (new).** "Quick Tips" cards introduce the features ([Insider blog](https://techcommunity.microsoft.com/blog/microsoft365insiderblog/introducing-the-new-sticky-notes-app-on-windows/4223819)).
- **Things 3.** A tutorial project ("Meet Things Mac") is offered the very first time you open the app, and Help > Create Tutorial Project brings it back later ([support](https://culturedcode.com/things/support/articles/2803553/)).
- **Raycast Notes.** No welcome note is documented. The manual starts with "create a new note" ([manual](https://manual.raycast.com/notes)).
- Not verified for classic MS Sticky Notes, Simple Sticky Notes, Zhorn, Notezilla, macOS Stickies, Keep, To Do and Todoist.

**What this means for Stucky.** Stucky already has a welcome window and a sample checklist. The two patterns worth copying:

- Make it repeatable: a "Show welcome again" or "Recreate sample note" item in Settings, like Things' Help item.
- Make the sample note teach, the way Things' tutorial project is itself a list of tasks. For example: "Press Tab to indent this", "Alt+Up moves me", "Ctrl+/ shows all shortcuts".

### 3.8 Backup, export, import, sync

- **MS Sticky Notes (classic).** Notes sync through a Microsoft account and are stored in Outlook/Exchange, where they count against the mailbox quota. To back up, export from Outlook.com. A work account needs Exchange Online ([troubleshoot](https://support.microsoft.com/en-us/windows/apps/stickynotes/troubleshoot-sticky-notes)).
- **MS Sticky Notes (new).** Sign in to sync, and existing Sticky Notes appear in the new app ([Insider blog](https://techcommunity.microsoft.com/blog/microsoft365insiderblog/introducing-the-new-sticky-notes-app-on-windows/4223819)). One review says sign-in is required to use the app at all, and that the old app will probably be removed eventually ([Guiding Tech](https://www.guidingtech.com/new-sticky-notes-vs-old-sticky-notes-whats-the-difference/)) _(secondary)_.
- **Simple Sticky Notes.** Settings > Database has Backup and Restore. Restoring permanently deletes all current notes, including trashed ones. A manual backup means closing the app and copying `Notes.db` ([help](https://www.simplestickynotes.com/help)). No cloud sync ([SourceForge listing](https://sourceforge.net/projects/simple-sticky-notes/)) _(secondary)_.
- **Zhorn.**
  - All data lives in one SQLite file, and the registry is untouched. Notes can be sent to other machines over TCP/IP or email ([Stickies home](https://www.zhornsoftware.co.uk/stickies/)).
  - Backup and restore moved into Settings in 10.0a. A 10.1c fix for a "repeating backup failure" message suggests backups run on a schedule ([versions](https://www.zhornsoftware.co.uk/stickies/versions.html)).
  - A separate tool, SSIT, picks individual notes out of a backup ([tools](https://www.zhornsoftware.co.uk/stickies/tools.html)).
- **Notezilla.** Syncs across PCs and phones, and can keep a separate set of desktop notes on each PC ([General tab](https://www.conceptworld.com/Notezilla/HelpTopic/Settings-General-Tab)).
- **macOS Stickies.** Import and export single notes as text. "Export All to Notes" creates one folder per note colour in Apple Notes ([guide](https://support.apple.com/en-ca/guide/stickies/welcome/10.3/mac/26)).
- **Google Keep.** Cloud storage. Deleted notes can be recovered for seven days ([archive & trash](https://support.google.com/keep/answer/6262765)). There is also the text-only version history above.
- **Raycast Notes.** Export to Markdown or HTML, with images exported as links to local files ([manual](https://manual.raycast.com/notes)). Deleted notes go to Recently Deleted first.
- **Tot.** File menu commands Save Backup (⌥⌘S) and Restore Backup (⌥⌘R) ([Tot shortcuts](https://iconfactory.happyfox.com/kb/article/6-tot-keyboard-shortcuts)).
- **7 Sticky Notes** had automated periodic backups and a Recycle Bin, and **Hott Notes** had an automated-backup tab ([MakeUseOf 2013](https://www.makeuseof.com/tag/7-sticky-notes-the-most-full-featured-sticky-notes-program-windows/), [MakeUseOf 2012](https://www.makeuseof.com/tag/bring-sticky-notes-deskop-hott-notes-windows/)) _(secondary)_.

**What this means for Stucky.** Merge-restore and the Trash are already ahead of Simple Sticky Notes' restore, which wipes everything. The recurring gap is scheduled backups: a daily copy of the SQLite file or the JSON export to a folder, keeping the last N copies. Tot's two plain menu commands (Save Backup / Restore Backup) are a good model for keeping it simple.

### 3.9 Appearance

- **MS Sticky Notes (classic).**
  - Formatting: B/I/U, strikethrough and bullets ([shortcuts](https://support.microsoft.com/en-US/accessibility/windows/stickynotes/keyboard-shortcuts-for-sticky-notes)). Pictures can be added ([get started](https://support.microsoft.com/en-US/Windows/Apps/StickyNotes/get-started-with-sticky-notes)).
  - Note colour is picked from the "..." menu, and the theme can be light, dark or follow Windows. The theme does not change the note header.
  - The font cannot be changed. Text size changes only through Windows accessibility settings ([troubleshoot](https://support.microsoft.com/en-us/windows/apps/stickynotes/troubleshoot-sticky-notes)).
- **MS Sticky Notes (new).** Screenshot capture, with the source app or website recorded and clickable. Double-clicking an image shows it at full size ([Insider blog](https://techcommunity.microsoft.com/blog/microsoft365insiderblog/introducing-the-new-sticky-notes-app-on-windows/4223819)).
- **Simple Sticky Notes** ([version history](https://www.simplestickynotes.com/simple-sticky-notes-version-history); [help](https://www.simplestickynotes.com/help)):
  - Colour palettes: Standard, Classic, and Pastel (6.6).
  - Dark mode: light/dark app mode (4.0, 2017) and light/dark notes (6.0, 2023).
  - Opacity levels (1.1) with a live preview (3.0), a HiDPI theme engine (6.5), Calibri in the default fonts (6.7.5), and rich text from a formatting menu.
- **Zhorn.** Skins and saved styles, Unicode and right-to-left text, images ([Stickies home](https://www.zhornsoftware.co.uk/stickies/)). Dark mode and tags came in 10.1a (2021), and justified paragraphs in 10.2a ([versions](https://www.zhornsoftware.co.uk/stickies/versions.html)).
- **Notezilla.**
  - Dark mode applies to the Notes Browser and the menus ([General tab](https://www.conceptworld.com/Notezilla/HelpTopic/Settings-General-Tab)).
  - Fully transparent notes that show only the text (9.0.21), transparent PNG notes with non-rectangular shapes (9.0.41), and a Dot Grid Paper skin (9.0.43) ([release notes](https://www.conceptworld.com/Notezilla/ReleaseNotes)).
- **macOS Stickies.** Colour menu, fonts through the Fonts window, Window > Translucent, and pictures or PDFs dragged into a note. "Use as Default" saves a note's look as the template for new notes ([guide](https://support.apple.com/en-mk/guide/stickies/stk34871/10.1/mac/10.13)).
- **Google Keep.** A Dark Mode setting ([settings](https://support.google.com/keep/answer/6358550?hl=en)). Bold, italic, underline and H1/H2 headings ([edit a note](https://support.google.com/keep/answer/2888246?hl=en)), on Android since Aug 2023 ([Workspace Updates](https://workspaceupdates.googleblog.com/2023/08/google-keep-notes-android-rich-text-formatting.html)) and on the web from May 2025 ([Android Authority](https://www.androidauthority.com/google-keep-web-text-formatting-3556614)) _(secondary for the web date)_.
- **Raycast Notes.** Markdown with headings, bold, italic, strikethrough, code, lists and checklists, plus a format bar. Zoom is Ctrl+= / Ctrl+- / Ctrl+0 or a setting ([manual](https://manual.raycast.com/notes)).
- **Microsoft guidance.** Zoom in, out and back to default are Ctrl++, Ctrl+- and Ctrl+0 ([Keyboard accelerators](https://learn.microsoft.com/en-us/windows/apps/design/input/keyboard-accelerators)).

**What this means for Stucky.** Stucky's S/M/L text size and its opacity that goes solid on hover are already ahead of classic MS Sticky Notes. A cheap addition is mapping Ctrl+= / Ctrl+- / Ctrl+0 to the text size. Rich text and images are clear post-1.0 territory. Most apps have some formatting, but Stucky's plain rows are a deliberate simplicity.

### 3.10 Window behaviour

**Show Desktop / Win+D**

- **Notezilla.**
  - Setting: "Hide notes on Show Desktop (Win+D)". Workarounds: Win+M and the extra taskbar button ([General tab](https://www.conceptworld.com/Notezilla/HelpTopic/Settings-General-Tab)).
  - 9.0.36 (5 Nov 2025): notes now stay visible on Win+D by default.
  - 9.0.37 (18 Nov 2025): fixed notes moving off secondary monitors when that option was on.
  - 9.0.26: fixed pinned (stay-on-top) notes misbehaving when the hide option was off ([release notes](https://www.conceptworld.com/Notezilla/ReleaseNotes)).
- **Zhorn.** The vendor says Show Desktop should show the desktop, and Stickies are windows like any other. It suggests Win+M instead: Stickies do not minimise, so they stay while other windows go, and Shift+Win+M brings the windows back ([KB00008](https://www.zhornsoftware.co.uk/support/kb.pl?q=00008)).
- **Demand signal.** A Mar-Apr 2026 Microsoft Tech Community thread asks for a sticky app that stays on one virtual desktop, sits behind or on top, and survives the Show Desktop button. The poster had tried several apps and none did all three. No official answer ([thread](https://techcommunity.microsoft.com/discussions/windows11/in-windows-11-why-doesn%E2%80%99t-pinning-a-sticky-note-to-a-specific-desktop-minimize-i/4504125)) _(secondary, community)_.
- **MS Sticky Notes (classic and new), Simple Sticky Notes.** Win+D behaviour not verified.

**Always on top**

- Classic MS Sticky Notes: not possible ([get started](https://support.microsoft.com/en-US/Windows/Apps/StickyNotes/get-started-with-sticky-notes)).
- New Sticky Notes: a pin icon on a popped-out note (Sep 2024, described as a top request) ([update](https://techcommunity.microsoft.com/blog/microsoft_365blog/onenote%E2%80%99s-new-sticky-notes-feature-for-windows-receives-update/4240339)).
- Simple Sticky Notes: "Always On Top" option since 1.2 (2010) ([version history](https://www.simplestickynotes.com/simple-sticky-notes-version-history)).
- Notezilla: Ctrl+Q ([shortcuts](https://conceptworld.com/Notezilla/HelpTopic/Keyboard-Shortcuts-Hotkeys)).
- macOS Stickies: Window > Float on Top ([guide](https://support.apple.com/en-mk/guide/stickies/stk34871/10.1/mac/10.13)).
- Todoist on Windows: Ctrl+F11 floats the window on top ([shortcuts](https://todoist.com/help/articles/use-keyboard-shortcuts-in-todoist-Wyovn2)).
- Raycast's Floating Notes were designed to float above all windows ([launch post](https://www.raycast.com/blog/raycast-notes)).

**Multiple monitors and lost notes**

- Zhorn: "Rescue Offscreen" in the tray moves a lost note to the middle of the screen ([KB00016](https://www.zhornsoftware.co.uk/support/kb.pl?q=00016)). 10.1b added an option to check desktop notes for rescue when they are created ([versions](https://www.zhornsoftware.co.uk/stickies/versions.html)).
- Notezilla: "Keep notes inside specific desktop area", and a choice of how notes rearrange when the display resolution changes ([General tab](https://www.conceptworld.com/Notezilla/HelpTopic/Settings-General-Tab)). Since 9.0.41, Win+Shift+Arrow moves a note that is stuck to a maximised window along with it ([release notes](https://www.conceptworld.com/Notezilla/ReleaseNotes)).
- Simple Sticky Notes: multi-monitor support since 1.3.3.2 (2010), per-monitor DPI in 5.0 ([version history](https://www.simplestickynotes.com/simple-sticky-notes-version-history)).
- Stucky's automatic rescue on unplug goes further than Zhorn's manual rescue. A manual "Bring all notes on screen" tray item is a cheap backstop.

**Collapse / roll-up**

- Zhorn: off by default. Turn it on in Options, then double-click the title bar, or right-click it and choose Rolled Up ([KB00005](https://www.zhornsoftware.co.uk/support/kb.pl?q=00005)). New notes can start rolled up (10.0a) ([versions](https://www.zhornsoftware.co.uk/stickies/versions.html)).
- Notezilla: Ctrl+O ([shortcuts](https://conceptworld.com/Notezilla/HelpTopic/Keyboard-Shortcuts-Hotkeys)). Rolled-up notes take less space when arranged (9.0.22) ([release notes](https://www.conceptworld.com/Notezilla/ReleaseNotes)).
- macOS Stickies: double-click the title bar. A collapsed note shows its first line in the title bar, and hovering shows when it was created and last edited ([guide](https://support.apple.com/en-ca/guide/stickies/welcome/10.3/mac/26)).
- 7 Sticky Notes had roll-up ([MakeUseOf 2013](https://www.makeuseof.com/tag/7-sticky-notes-the-most-full-featured-sticky-notes-program-windows/)) _(secondary)_.

**Snapping and arranging**

- Zhorn: snaps to other notes and to screen edges ([Stickies home](https://www.zhornsoftware.co.uk/stickies/)).
- Simple Sticky Notes: snapping and aligning (2.2) ([version history](https://www.simplestickynotes.com/simple-sticky-notes-version-history)).
- Notezilla: snap to grid ([General tab](https://www.conceptworld.com/Notezilla/HelpTopic/Settings-General-Tab)).
- macOS Stickies: Window > Arrange By ([guide](https://support.apple.com/en-mk/guide/stickies/stk34871/10.1/mac/10.13)).

**Hiding notes**

- Notezilla 9.0.43 (Aug 2026) removed hiding a single note. The vendor said it added complexity and confusion; users hide all desktop notes at once instead. "Bring notes on top" was folded into "Show all notes" ([release notes](https://www.conceptworld.com/Notezilla/ReleaseNotes)).
- Simple Sticky Notes shows all notes on a single tray click (2.3) ([version history](https://www.simplestickynotes.com/simple-sticky-notes-version-history)).
- Zhorn's Scoop tool has `-show` and `-hide` command-line switches ([tools](https://www.zhornsoftware.co.uk/stickies/tools.html)).
- Stucky keeps a per-note hidden state and a Dashboard filter for it. Notezilla's retreat is a warning: hidden notes are easy to lose. The Visible/Hidden filter is the right counterweight, so keep it easy to find.

**Size**

- Resize to fit the text: Simple Sticky Notes "Fit to Content" (6.5, Jul 2024) ([version history](https://www.simplestickynotes.com/simple-sticky-notes-version-history)), Notezilla Ctrl+E ([shortcuts](https://conceptworld.com/Notezilla/HelpTopic/Keyboard-Shortcuts-Hotkeys)).
- macOS Stickies: a corner triangle maximises a note and restores it ([guide](https://support.apple.com/en-mk/guide/stickies/stk34871/10.1/mac/10.13)).

**Attach a note to an app or window**

- Zhorn: attach to an application, website, document or folder, so the note shows only when that thing is on screen ([Stickies home](https://www.zhornsoftware.co.uk/stickies/)).
- Notezilla: Ctrl+W sticks a note to a window ([shortcuts](https://conceptworld.com/Notezilla/HelpTopic/Keyboard-Shortcuts-Hotkeys)).
- New MS Sticky Notes: records the source app or website automatically ([Insider blog](https://techcommunity.microsoft.com/blog/microsoft365insiderblog/introducing-the-new-sticky-notes-app-on-windows/4223819)).
- Clearly post-1.0, but a recurring premium feature.

---

## 4. Conventions worth copying

### 4.1 Move a list item up or down

| Binding (Windows unless noted)                      | Used by                                                                                                                                                                                                                                                                                 | Notes                                                                                               |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| **Alt+Up / Alt+Down**                               | VS Code: Move Line Up/Down ([keybindings](https://code.visualstudio.com/docs/reference/default-keybindings))                                                                                                                                                                            | In VS Code, Shift+Alt+Up/Down means _copy_ the line                                                 |
| **Alt+Shift+Up / Alt+Shift+Down**                   | OneNote: move selected paragraphs ([OneNote](https://support.microsoft.com/en-gb/accessibility/onenote/keyboard-shortcuts-in-onenote)); Word: move paragraphs ([Microsoft blog, 2010](https://learn.microsoft.com/en-us/archive/blogs/hub/move-paragraphs-up-and-down-quickly-in-word)) | The Windows Office habit. Word's current shortcut table was seen only through copies (not verified) |
| **Ctrl+Shift+Up / Ctrl+Shift+Down**                 | Notion: move the selected block ([Notion](https://www.notion.com/help/keyboard-shortcuts))                                                                                                                                                                                              | Notion selects the block first (Esc)                                                                |
| Ctrl+Cmd+Up/Down (Mac)                              | Apple Notes ([Notes shortcuts](https://support.apple.com/en-ca/guide/notes/apd46c25187e/4.13/mac/27))                                                                                                                                                                                   | Works for list and checklist items                                                                  |
| Cmd+Up/Down; Opt+Cmd+Up/Down to top or bottom (Mac) | Things 3 ([shortcuts](https://culturedcode.com/things/support/articles/2785159/))                                                                                                                                                                                                       | The only app found with a "move to top/bottom" binding                                              |
| Shift+N / Shift+P                                   | Google Keep ([shortcuts](https://support.google.com/keep/answer/12862970?hl=en))                                                                                                                                                                                                        | Only works outside text editing                                                                     |
| Command only, no default key                        | Raycast Notes (Action Panel), Obsidian ("Move line up/down")                                                                                                                                                                                                                            | Obsidian users commonly bind their own keys _(secondary)_                                           |
| Drag only                                           | Todoist, Keep (handle)                                                                                                                                                                                                                                                                  |                                                                                                     |

**Keys to avoid for moving items:**

- Ctrl+Up/Down: in Todoist it moves _focus_ to the next task while editing ([Todoist](https://todoist.com/help/articles/use-keyboard-shortcuts-in-todoist-Wyovn2)).
- Alt+arrows for moving the note _window_ (as Zhorn does, [KB00016](https://www.zhornsoftware.co.uk/support/kb.pl?q=00016)). If Stucky ever adds keyboard window moves, they need different keys.

**Recommended semantics**, drawn from Obsidian 1.15, Keep and Todoist:

- Moving a parent carries its sub-tasks.
- A sub-task moves among its siblings. Whether it can move past its parent's boundary is a design choice; Obsidian users complained when they lost single-line moves.
- The caret stays in the moved row.
- Each move is one undo step.
- At the top or bottom of the list nothing happens; do not wrap around.
- Alt+Shift+Up/Down as an alias for move suits Office users but takes the keys VS Code uses for duplicating a line. Pick one meaning. Stucky's users are more likely to come from Office than from VS Code, but that is a judgement, not something I measured.

### 4.2 Indent and outdent

- **Tab / Shift+Tab:** Apple Notes, macOS Stickies lists, Notion, OneNote (at the start of a line), Simple Sticky Notes 6.9. Stucky already has Tab ([Apple Notes](https://support.apple.com/en-ca/guide/notes/apd46c25187e/4.13/mac/27); [Stickies](https://support.apple.com/en-mk/guide/stickies/stk34871/10.1/mac/10.13); [Notion](https://www.notion.com/help/keyboard-shortcuts); [OneNote](https://support.microsoft.com/en-gb/accessibility/onenote/keyboard-shortcuts-in-onenote); [Simple](https://www.simplestickynotes.com/simple-sticky-notes-version-history)).
- **Ctrl+] / Ctrl+[:** Google Keep, Todoist, VS Code (Cmd-] / Cmd-[ in Apple Notes, ⌘] / ⌘[ in Tot) ([Keep](https://support.google.com/keep/answer/12862970?hl=en); [Todoist](https://todoist.com/help/articles/use-keyboard-shortcuts-in-todoist-Wyovn2); [VS Code](https://code.visualstudio.com/docs/reference/default-keybindings)).
- **Alt+Shift+Right / Left:** OneNote.
- **Backspace at the start of a sub-task outdents it:** Simple Sticky Notes 6.9 improved this ([version history](https://www.simplestickynotes.com/simple-sticky-notes-version-history)).
- **Rules:** the first item cannot be indented (Keep). No item can be more than one level deeper than the one above (Obsidian 1.15.1). Both match Stucky's one-level model.

### 4.3 Tick a checkbox from the keyboard

- **Ctrl+Enter:** Notion and Raycast Notes ([Notion](https://www.notion.com/help/keyboard-shortcuts); [Raycast](https://manual.raycast.com/notes.md)).
- Ctrl+1: OneNote's To Do tag. Shift-Cmd-U: Apple Notes. Cmd+K: Things. E: Todoist, outside editing.
- Ctrl+D completes a task in MS To Do ([To Do](https://support.microsoft.com/en-us/todo/using-keyboard-shortcuts-in-microsoft-to-do)) but **deletes the note** in MS Sticky Notes and Notezilla. Do not use Ctrl+D for ticking in a sticky-notes app.

### 4.4 Show the shortcut list

- **Ctrl+/**: Google Docs, Google Keep (accessibility page) ([Docs](https://support.google.com/docs/answer/179738?hl=en); [Keep](https://support.google.com/keep/answer/16914649)). It works while typing, so it fits Stucky.
- **`?`**: Keep, Todoist. Only outside text fields.
- **Help > Keyboard Shortcuts**: Things. Help > Keyboard Shortcut Reference (PDF): VS Code.
- **A searchable shortcuts editor**: VS Code (Ctrl+K Ctrl+S, filter by command or by keys pressed) ([VS Code](https://code.visualstudio.com/docs/configure/keybindings)).
- **Shortcuts next to commands**: Raycast Action Panel. Microsoft recommends menu labels and tooltips ([Raycast](https://www.raycast.com/blog/raycast-notes); [Microsoft](https://learn.microsoft.com/en-us/windows/apps/design/input/keyboard-accelerators)).
- F1 is not a reliable convention. VS Code uses it for the Command Palette, and Microsoft's table of common accelerators does not list it.

**For Stucky:**

- A read-only "Keyboard shortcuts" section in Settings.
- Ctrl+/ opens it from any note or the Dashboard.
- Key hints in tray menu items ("New note Ctrl+Alt+N") and in toolbar tooltips.

### 4.5 Undo and redo

- Undo is **Ctrl+Z** everywhere.
- Redo:
  - **Ctrl+Y**: Microsoft guidance, MS Sticky Notes, OneNote, VS Code.
  - **Ctrl+Shift+Z**: Google Docs, where Ctrl+Y repeats the last action; also the Mac habit (⇧⌘Z in Tot).
  - **Both**: Obsidian on Windows.
  - Bind both. The sources are in [3.3](#33-undo-and-redo).
- Undo scope across the apps:
  - per editing session: Keep;
  - a time-limited toast: Todoist;
  - app-level undo for destructive actions: Simple Sticky Notes;
  - no undo, only a confirmation dialog: classic MS Sticky Notes.
- Implementation hook: cancel `beforeinput` events of type `historyUndo` and `historyRedo` ([spec](https://w3c.github.io/input-events/)), so the browser's undo and the app's own stack do not fight.

### 4.6 Select several rows, and line operations

- **Select rows, not text.** Notion: Esc selects the block, then Ctrl+Shift+arrows move it ([Notion](https://www.notion.com/help/keyboard-shortcuts)). Things: Shift+Up/Down extend the selection. Todoist: Shift+click and Ctrl+click ([Things](https://culturedcode.com/things/support/articles/2785159/); [Todoist](https://todoist.com/help/articles/use-keyboard-shortcuts-in-todoist-Wyovn2)).
  - For Stucky: Shift+Up/Down at a row's first or last character could switch to row selection. The selected rows then take Ctrl+C / Ctrl+X / Delete / Tab / Alt+Up/Down / Ctrl+Enter as a group.
  - That gets most of the value of multi-line selection without fighting contenteditable boundaries. This is my suggestion, modelled on Notion and Things, not something either documents for this exact gesture.
- **Ctrl+X with nothing selected cuts the line.** VS Code and Obsidian do this, so Stucky's current behaviour matches them. Both also **copy** the line on Ctrl+C with nothing selected, which Stucky could add ([VS Code](https://code.visualstudio.com/docs/reference/default-keybindings); [Obsidian](https://obsidian.md/help/editing-shortcuts)).
- **Ctrl+Shift+K deletes the line:** VS Code, Obsidian.
- **Duplicate a line:** Shift+Alt+Down in VS Code. Ctrl+D in Notion, but that clashes with "delete note" in sticky apps.
- **Paste as plain text:** Ctrl+Shift+V in Notezilla, ⇧⌘V in Tot ([Notezilla](https://conceptworld.com/Notezilla/HelpTopic/Keyboard-Shortcuts-Hotkeys); [Tot](https://iconfactory.happyfox.com/kb/article/6-tot-keyboard-shortcuts)).

### 4.7 Note, window and global shortcuts

| Action               | Binding                                                                                                                                                                                                                            | Used by                                                                                 |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| New note             | Ctrl+N                                                                                                                                                                                                                             | MS Sticky Notes, Notezilla, Microsoft guidance                                          |
| Close note           | Ctrl+W                                                                                                                                                                                                                             | MS Sticky Notes, Microsoft guidance (Notezilla uses it for "stick to window")           |
| Delete note          | Ctrl+D                                                                                                                                                                                                                             | MS Sticky Notes, Notezilla. Microsoft guidance lists Del / Ctrl+D as "delete with undo" |
| Next / previous note | Ctrl+Tab / Ctrl+Shift+Tab                                                                                                                                                                                                          | MS Sticky Notes, Notezilla                                                              |
| Search               | Ctrl+F (Esc clears)                                                                                                                                                                                                                | MS Sticky Notes, To Do, Notezilla, Things (Cmd+F)                                       |
| Text size            | Ctrl+= / Ctrl+- / Ctrl+0                                                                                                                                                                                                           | Microsoft guidance (zoom), Raycast Notes                                                |
| Toggle on top        | Ctrl+Q (Notezilla); Ctrl+F11 (Todoist window)                                                                                                                                                                                      |                                                                                         |
| Fit note to content  | Ctrl+E                                                                                                                                                                                                                             | Notezilla                                                                               |
| Insert date/time     | Ctrl+Alt+D                                                                                                                                                                                                                         | Notezilla                                                                               |
| Global: new note     | Ctrl+Shift+U at the mouse position (Notezilla help; defaults moved to Win-key combos in 9.0.37); Win+Alt+S (new MS Sticky Notes launcher); Ctrl+Space (Todoist Quick Add, Things Quick Entry); Alt+N (suggested for Raycast Notes) |                                                                                         |

Sources: [MS Sticky Notes](https://support.microsoft.com/en-US/accessibility/windows/stickynotes/keyboard-shortcuts-for-sticky-notes), [Notezilla](https://conceptworld.com/Notezilla/HelpTopic/Keyboard-Shortcuts-Hotkeys), [Microsoft guidance](https://learn.microsoft.com/en-us/windows/apps/design/input/keyboard-accelerators), [Todoist](https://todoist.com/help/articles/use-keyboard-shortcuts-in-todoist-Wyovn2), [Things](https://culturedcode.com/things/support/articles/2785159/), [Raycast](https://manual.raycast.com/notes).

### 4.8 The four ideas on the table, against the evidence

My judgement, based on the sections above. It decides nothing for you.

1. **Alt+Up/Down to move an item.** Small and well supported by precedent (VS Code, plus the Office Alt+Shift variant). Before 1.0 is reasonable, if it ships with the semantics in 4.1: the parent carries its children, one undo step, no wrap-around.
2. **A "view shortcuts" panel.** The cheapest polish on this list, and every documented pattern supports it. Ctrl+/ plus a Settings section plus key hints in the tray and tooltips. Before 1.0.
3. **Better undo across rows.** The biggest usability gap compared with single-editor apps. The spec gives a clean hook (`beforeinput` history types). There is a lot of surface to cover (typing, splits, merges, moves, ticks, cuts), so after 1.0 unless it is already started. A cheap interim step: make whole-row actions (Ctrl+X line cut, deleting a row) undoable first. Simple Sticky Notes shows that undoing destructive actions is the part users notice.
4. **Multi-line selection.** Use row selection, Notion and Things style, rather than true text selection across rows. After 1.0. It depends on (3) to be safe, because moving or deleting several rows has to be undoable.

Other cheap pre-1.0 candidates from this research:

- Ctrl+= / Ctrl+- / Ctrl+0 for text size.
- Ctrl+Enter to tick an item.
- Shift+Tab and Ctrl+] / Ctrl+[ as indent aliases.
- A clear error when the global hotkey cannot be registered.
- A "show welcome again" item.

Post-1.0 candidates:

- "Hide until..." reminders.
- Scheduled backups.
- Fit-to-content.
- A choice of what ticking does (strike in place, move to bottom, or hide).

---

## 5. Sources

Primary unless marked _(secondary)_. Most were fetched on 2026-11-29.

**Microsoft Sticky Notes**

- Keyboard shortcuts for Sticky Notes: https://support.microsoft.com/en-US/accessibility/windows/stickynotes/keyboard-shortcuts-for-sticky-notes
- Get started with Sticky Notes: https://support.microsoft.com/en-US/Windows/Apps/StickyNotes/get-started-with-sticky-notes
- Troubleshoot Sticky Notes: https://support.microsoft.com/en-us/windows/apps/stickynotes/troubleshoot-sticky-notes
- Sticky Notes help index: https://support.microsoft.com/en-US/Windows/Apps/StickyNotes/sticky-notes-help
- Introducing the new Sticky Notes app (Insider blog, Feb 2024, updated Aug 2024): https://techcommunity.microsoft.com/blog/microsoft365insiderblog/introducing-the-new-sticky-notes-app-on-windows/4223819
- OneNote's new Sticky Notes receives update (Sep 2024): https://techcommunity.microsoft.com/blog/microsoft_365blog/onenote%E2%80%99s-new-sticky-notes-feature-for-windows-receives-update/4240339
- _(secondary)_ Guiding Tech, new vs old Sticky Notes (updated Mar 2026): https://www.guidingtech.com/new-sticky-notes-vs-old-sticky-notes-whats-the-difference/
- _(secondary, community)_ Tech Community thread on virtual desktops and Show Desktop (2026): https://techcommunity.microsoft.com/discussions/windows11/in-windows-11-why-doesn%E2%80%99t-pinning-a-sticky-note-to-a-specific-desktop-minimize-i/4504125

**Simple Sticky Notes (Simnet)**

- Help: https://www.simplestickynotes.com/help
- Version history (latest 6.9, 22 Feb 2026): https://www.simplestickynotes.com/simple-sticky-notes-version-history
- Screenshots: https://www.simplestickynotes.com/screenshots
- _(secondary)_ SourceForge listing: https://sourceforge.net/projects/simple-sticky-notes/

**Stickies (Zhorn Software)**

- Product page: https://www.zhornsoftware.co.uk/stickies/
- Version history (latest 10.2a, Jan 2025): https://www.zhornsoftware.co.uk/stickies/versions.html
- KB00005 Roll up a sticky: https://www.zhornsoftware.co.uk/support/kb.pl?q=00005
- KB00008 Pin Stickies to the desktop: https://www.zhornsoftware.co.uk/support/kb.pl?q=00008
- KB00016 A sticky you can't grab: https://www.zhornsoftware.co.uk/support/kb.pl?q=00016
- Tools: https://www.zhornsoftware.co.uk/stickies/tools.html

**Notezilla (Conceptworld)**

- Keyboard shortcuts and hotkeys: https://conceptworld.com/Notezilla/HelpTopic/Keyboard-Shortcuts-Hotkeys
- Settings, General tab: https://www.conceptworld.com/Notezilla/HelpTopic/Settings-General-Tab
- Settings, Hotkeys tab: https://www.conceptworld.com/Notezilla/HelpTopic/Settings-Hotkeys-Tab
- Release notes (latest 9.0.44, 10 Nov 2026): https://www.conceptworld.com/Notezilla/ReleaseNotes

**7 Sticky Notes, Hott Notes** (no maintained vendor pages found; 7stickynotes.com failed TLS verification)

- _(secondary)_ MakeUseOf on 7 Sticky Notes (May 2013): https://www.makeuseof.com/tag/7-sticky-notes-the-most-full-featured-sticky-notes-program-windows/
- _(secondary)_ MakeUseOf on Hott Notes (Feb 2012): https://www.makeuseof.com/tag/bring-sticky-notes-deskop-hott-notes-windows/

**macOS Stickies (Apple)**

- Stickies User Guide, 10.3 (macOS 26/27): https://support.apple.com/en-ca/guide/stickies/welcome/10.3/mac/26
- Keep sticky notes on your desktop (10.1): https://support.apple.com/en-mk/guide/stickies/stk34871/10.1/mac/10.13
- _(secondary)_ Wikipedia, Stickies (Apple): https://en.wikipedia.org/wiki/Stickies_(Apple)

**Google Keep**

- Keyboard shortcuts: https://support.google.com/keep/answer/12862970?hl=en
- Use Keep with a screen reader: https://support.google.com/keep/answer/16914649
- Make a list: https://support.google.com/keep/answer/6395451?hl=en
- List and sharing settings: https://support.google.com/keep/answer/6358550?hl=en
- Create or edit a note: https://support.google.com/keep/answer/2888246?hl=en
- Version history: https://support.google.com/keep/answer/13820887
- Reminders: https://support.google.com/keep/answer/3187168?hl=en
- Archive and trash: https://support.google.com/keep/answer/6262765
- Workspace Updates, rich text on Android (Aug 2023): https://workspaceupdates.googleblog.com/2023/08/google-keep-notes-android-rich-text-formatting.html
- _(secondary)_ Android Authority, web formatting (May 2025): https://www.androidauthority.com/google-keep-web-text-formatting-3556614
- _(secondary)_ 9to5Google, sub-tasks (2018): https://9to5google.com/2018/06/08/google-keep-subtasks/
- _(secondary)_ Alphr, undo scope: https://www.alphr.com/google-keep-undo-edit-how/

**Microsoft To Do**

- Keyboard shortcuts: https://support.microsoft.com/en-us/todo/using-keyboard-shortcuts-in-microsoft-to-do
- What's new: https://support.microsoft.com/en-us/todo/what-s-new-in-microsoft-to-do
- Tips and tricks (index): https://support.microsoft.com/en-us/office/tips-tricks-for-microsoft-to-do-a6b98b37-5b16-496e-838f-9462a05984f4
- _(secondary)_ Windows Report, hide completed tasks: https://windowsreport.com/microsoft-to-do-hide-completed-tasks/

**Todoist**

- Keyboard shortcuts: https://todoist.com/help/articles/use-keyboard-shortcuts-in-todoist-Wyovn2
- Sub-tasks: https://www.todoist.com/help/todoist/features/use-sub-tasks-in-todoist-kMamDo
- Completed tasks: https://todoist.com/help/articles/view-completed-tasks-in-todoist-J19h2s
- Troubleshoot Quick Add: https://www.todoist.com/help/todoist/troubleshooting/troubleshoot-quick-add-issues-with-the-todoist-desktop-apps-KRZBCdvWO

**Things 3 (Cultured Code)**

- Keyboard shortcuts (Mac): https://culturedcode.com/things/support/articles/2785159/
- Tutorial project: https://culturedcode.com/things/support/articles/2803553/

**Raycast Notes**

- Manual: https://manual.raycast.com/notes (Markdown version with the shortcut table: https://manual.raycast.com/notes.md)
- Meet the new Raycast Notes (Nov 2024): https://www.raycast.com/blog/raycast-notes
- Raycast for Windows 0.46 changelog (Feb 2026): https://www.raycast.com/changelog/windows/0-46.md

**Tot (The Iconfactory)**

- Keyboard shortcuts: https://iconfactory.happyfox.com/kb/article/6-tot-keyboard-shortcuts

**Apple Notes**

- Keyboard shortcuts (Mac): https://support.apple.com/en-ca/guide/notes/apd46c25187e/4.13/mac/27
- Add lists (Mac): https://support.apple.com/en-ca/guide/notes/apd93c815aa0/4.13/mac/27

**Obsidian**

- Editing shortcuts: https://obsidian.md/help/editing-shortcuts
- Changelog (1.15, 1.15.1): https://obsidian.md/changelog/
- Classic Line Moves plugin: https://community.obsidian.md/plugins/classic-line-moves
- _(secondary, forum)_ Separate commands for single item vs children: https://forum.obsidian.md/t/separate-commands-for-moving-indenting-a-single-list-item-vs-all-of-its-children-or-add-toggle-to-change-the-behavior/121647

**VS Code**

- Default keybindings: https://code.visualstudio.com/docs/reference/default-keybindings
- Keybindings and the Keyboard Shortcuts editor: https://code.visualstudio.com/docs/configure/keybindings

**Conventions and platform**

- Microsoft, Keyboard accelerators (Windows apps): https://learn.microsoft.com/en-us/windows/apps/design/input/keyboard-accelerators
- OneNote keyboard shortcuts: https://support.microsoft.com/en-gb/accessibility/onenote/keyboard-shortcuts-in-onenote
- Microsoft archived blog, moving paragraphs in Word (2010): https://learn.microsoft.com/en-us/archive/blogs/hub/move-paragraphs-up-and-down-quickly-in-word
- Notion keyboard shortcuts: https://www.notion.com/help/keyboard-shortcuts
- Google Docs keyboard shortcuts: https://support.google.com/docs/answer/179738?hl=en
- W3C Input Events Level 2: https://w3c.github.io/input-events/

### Not verified

- How classic and new Microsoft Sticky Notes and Simple Sticky Notes behave on Win+D.
- Whether the new Microsoft Sticky Notes has its own shortcut list, any reminders, or text formatting.
- Notezilla's current default global hotkeys. The help page says Ctrl+Shift+U, but the release notes say defaults moved to Win-key combos.
- Whether any Notezilla checklist option moves ticked items automatically. The vendor Q&A pages would not load.
- Things: what ticking a checklist item does, and whether Cmd+Up/Down works on checklist items.
- Obsidian default hotkeys for "Move line up/down" (none listed on the help page) and for toggling a checkbox.
- macOS Stickies key equivalents for Float on Top and Translucent (Wikipedia only).
- Word's current shortcut table for moving paragraphs (seen only in copies and a 2010 Microsoft blog).
- Onboarding for most apps other than Things and the new Microsoft Sticky Notes.
- Whether a global Ctrl+Alt+N blocks AltGr+N characters on some keyboard layouts. Test this directly.
