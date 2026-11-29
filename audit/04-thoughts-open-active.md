# THOUGHTS.md: the Open, Active items for 1.0

The four items under "Open, Active" in [THOUGHTS.md](../THOUGHTS.md), each worked out against the code as it stands at `96970f6` (Version 1.0.0): the behaviour, where the change goes, and the edge cases. Three need work; the fourth (the dev links) is already done. The design side of the same items is in [01-design-and-ux.md §3](01-design-and-ux.md#3-the-thoughtsmd-items-design-side). This file has taken its corrections (ticks, the Office alias, the Settings group, icons, dialog width, thumb colour), so the two now agree.

None of the four touches note windows, layers or focus, so they don't put Win+D at risk. The shortcuts dialog lives in the Dashboard only.

---

## 1. Alt+Up / Alt+Down moves a line

### Behaviour

Works in both note kinds (a text note's indented lines are sub-items too) and in the Dashboard's side pane, since both use [RowEditor.svelte](../src/lib/editor/RowEditor.svelte).

| Row being moved                            | Alt+Up                                                                                                                | Alt+Down                                                                                                  |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Top-level row                              | Swaps with the block above. A block is a top-level row plus its sub-tasks, so the row's own sub-tasks travel with it. | Swaps with the block below.                                                                               |
| Sub-task                                   | Swaps with the row above. If that row is its parent, the sub-task becomes the last sub-task of the block above.       | Swaps with the row below. If that row is the next top-level row, the sub-task becomes its first sub-task. |
| First row                                  | Nothing.                                                                                                              |                                                                                                           |
| Last row (or last block)                   |                                                                                                                       | Nothing.                                                                                                  |
| A sub-task that would land at the very top | Nothing. A sub-task never becomes row 0.                                                                              |                                                                                                           |

That is VS Code's "move line" for sub-tasks (a plain line swap) and a block move for top-level rows, which stops a parent from picking up or dropping someone else's sub-tasks on the way past.

The caret stays on the moved row at the same character, and the row scrolls into view (`span.focus()` already does that in `apply`).

**Keys.** Alt+Shift+Up/Down does the same thing. Office and OneNote use the Shift form, so people arrive with either habit, and the branch below matches it for free because it doesn't check `shiftKey`.

**Ticks.** A move never changes a tick. [toggleRow](../src/lib/rows.ts) keeps the rule "a ticked parent has every sub-task ticked", and a move can break it by putting an unticked sub-task under a ticked parent. Unticking the parent to restore the rule would mean moving the row back doesn't put things back as they were. Keeping moves pure keeps them reversible, which matters while there's no Ctrl+Z for them. ([indentRow](../src/lib/rows.ts) can break the same rule: Tab under a ticked parent leaves it ticked. That's a separate, older question.)

**Undo.** Like every other structural edit, a move can't be undone with Ctrl+Z (Q-11 in [03-qol-polish-and-roadmap.md](03-qol-polish-and-roadmap.md)). Alt+the other arrow puts it back, which is enough for 1.0.

**No animation.** The move is instant: it repeats while the key is held, and any animation would make that feel laggy. At the top or bottom, and in the read-only Trash pane, nothing happens. Releasing Alt mustn't open the window's system menu; check that once on a note window.

### The change

A pure function in [rows.ts](../src/lib/rows.ts), next to `indentRow`:

```ts
/** Alt+Up (-1) or Alt+Down (1): moves row i, keeping the caret on it. A top-level
 *  row moves with its sub-tasks; a sub-task moves one line and may change parent. */
export function moveRow(rows: Row[], i: number, direction: -1 | 1, offset: number): Edit | null {
	const row = rows[i];
	const focus = { id: row.id, offset };
	if (row.indent === 1) {
		const j = i + direction;
		if (j <= 0 || j >= rows.length) return null; // never off the end, never to row 0
		const next = rows.slice();
		[next[i], next[j]] = [next[j], next[i]];
		return { rows: next, focus };
	}
	const end = i + 1 + childIndexes(rows, i).length; // this block is rows[i..end)
	if (direction === -1) {
		if (i === 0) return null;
		const above = Math.max(parentIndex(rows, i), 0); // the block above starts here
		return {
			rows: [
				...rows.slice(0, above),
				...rows.slice(i, end),
				...rows.slice(above, i),
				...rows.slice(end)
			],
			focus
		};
	}
	if (end >= rows.length) return null;
	const belowEnd = end + 1 + childIndexes(rows, end).length;
	return {
		rows: [
			...rows.slice(0, i),
			...rows.slice(end, belowEnd),
			...rows.slice(i, end),
			...rows.slice(belowEnd)
		],
		focus
	};
}
```

`Math.max(…, 0)` covers one odd case: a text note whose first lines start with two spaces parses as sub-items at the top with no parent ([parseRows](../src/lib/rows.ts) doesn't promote row 0 the way `withoutRow` and `convertContent` do). Moving the first real top-level row up then swaps with that whole run.

In [RowEditor.svelte](../src/lib/editor/RowEditor.svelte) `onkeydown`, add a branch **before** the plain `ArrowUp` / `ArrowDown` branches (they'd match first otherwise):

```ts
} else if (event.altKey && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
	event.preventDefault();
	void apply(moveRow(rows, i, event.key === 'ArrowUp' ? -1 : 1, start));
}
```

Saving needs nothing new: `rows` changes, the `$effect` serialises and calls `onchange`.

### Tests to add to [rows.test.ts](../src/lib/rows.test.ts)

- A parent with two sub-tasks moves up past a plain row, and down past another parent with sub-tasks, as one block.
- A first sub-task moves up: it becomes the last sub-task of the block above.
- A last sub-task moves down: it becomes the first sub-task of the next top-level row.
- The first sub-task of row 0 can't move up (would land at row 0). Row 0 can't move up. The last block can't move down.
- No move changes any `done` flag, and moving a row and then moving it back returns the original rows.
- `focus.id` is the moved row's id, `focus.offset` unchanged.
- Text kind: the same moves, and serialisation keeps the two-space indent.

---

## 2. A shortcuts view in Settings, below the hotkey

### Where

A new **Keyboard** group in Settings with two rows. The "New notes" group holds defaults for new notes (colour, layer), and a list of every key doesn't belong there:

- **New note shortcut**: today's Hotkey row, moved here, with the `mage/file-plus` icon (it makes a note).
- **All shortcuts**, with the `mage/keyboard` icon. Description: _Keys for notes, checklists and the Dashboard_. Control: a **View** button that opens a modal dialog.

That still matches THOUGHTS.md ("below the keybind option"). Update the icon table in DESIGN.md. (An earlier draft of this file suggested `mage/command`. MageIcons has no such icon, and ⌘ is on DESIGN.md's banned-glyph list anyway.)

Also open the same dialog with **Ctrl+/** anywhere in the Dashboard (the convention in many Windows apps; see [research/competitors.md](research/competitors.md)), and mention Ctrl+/ in the dialog's footer.

### The dialog

[Dialog.svelte](../src/lib/ui/Dialog.svelte) is a confirm dialog (title, one line of body, Cancel and a confirm button), so add a `ShortcutsDialog.svelte` built the same way: a `<dialog>` opened with `showModal()` (focus trap, Escape, scrim for free), a title, a close button, then groups of rows with the keys in [Kbd](../src/lib/ui/Kbd.svelte) on the right. Make it 480px wide: `w-120` once [D-01](01-design-and-ux.md#d-01-the-spacing-scale-renders-at-81-of-the-spec) fixes the spacing unit, `w-[480px]` if it hasn't landed. (Anything in `rem` follows the 13px root, so `w-[28rem]` would be 364px.) The body scrolls with `scrollbar-app` (item 3) above `100vh - 96px`. The full layout and proposed rows are in [01 §3.2](01-design-and-ux.md#32-a-shortcuts-view-in-settings). Arrows in key names are MageIcons (`arrow-up`, `arrow-down`) inside Kbd, because DESIGN.md bans Unicode arrows.

Keep the list in one place, `src/lib/shortcuts.ts`, exported as data (`{ keys: string[]; action: string }[]` per group), so the dialog, the welcome window and any tooltips read the same source. The new-note row takes its keys from `keysOf(settings.hotkey)`, so it shows the hotkey the person actually chose.

### Every shortcut the app has today (from the code)

| Where               | Keys                              | What it does                                                                         | Source                                                                     |
| ------------------- | --------------------------------- | ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------- |
| Anywhere in Windows | Ctrl+Alt+N (or the chosen hotkey) | New note at the mouse                                                                | [hotkey.rs](../src-tauri/src/hotkey.rs), [lib.rs](../src-tauri/src/lib.rs) |
| In a note           | Enter                             | New line. On an empty sub-item: move it back out                                     | [RowEditor.svelte:103](../src/lib/editor/RowEditor.svelte:103)             |
|                     | Tab / Shift+Tab                   | Make a sub-item / move it back out                                                   | [RowEditor.svelte:116](../src/lib/editor/RowEditor.svelte:116)             |
|                     | Backspace at the start of a line  | Join with the line above (a sub-item moves back out first; an empty line is removed) | [RowEditor.svelte:119](../src/lib/editor/RowEditor.svelte:119)             |
|                     | Ctrl+X with nothing selected      | Cut the whole line                                                                   | [RowEditor.svelte:108](../src/lib/editor/RowEditor.svelte:108)             |
|                     | Up / Down                         | Move between lines                                                                   | [RowEditor.svelte:130](../src/lib/editor/RowEditor.svelte:130)             |
|                     | Ctrl+click a link                 | Open it                                                                              | [RowEditor.svelte:216](../src/lib/editor/RowEditor.svelte:216)             |
|                     | Alt+Up / Alt+Down                 | Move a line (item 1, new)                                                            |                                                                            |
| Dashboard           | Ctrl+F                            | Search                                                                               | [+page.svelte:222](../src/routes/+page.svelte:222)                         |
|                     | Escape                            | Close the side pane                                                                  | [+page.svelte:225](../src/routes/+page.svelte:225)                         |
| Changing the hotkey | Enter / Escape                    | Confirm / discard the new keys                                                       | [HotkeyInput.svelte:71](../src/lib/ui/HotkeyInput.svelte:71)               |

Writing the list out shows four gaps worth closing in the same change, because the dialog will otherwise advertise their absence:

1. **No way out of the text by keyboard.** Tab always indents, so focus never reaches the header (colour, pin, menu, hide). Make **Escape** move focus to the header's first button (the header already shows on `focus-within`), and Escape in the header return to the row you left. Give the checkbox buttons `tabindex="-1"`, since Ctrl+Enter replaces them for the keyboard. This is [D-06](01-design-and-ux.md#d-06-the-keyboard-cant-tick-tasks-and-tab-traps-focus). It's better than letting Tab through only when it can't indent ([C-10](02-code-and-bugs.md#c-10-medium-tab-is-trapped-in-the-note-rows-so-the-header-buttons-cant-be-reached-by-keyboard)): with that, whether Tab indents or leaves depends on which row you're on.

2. **No way to tick a checklist item from the keyboard.** Tab is taken by indenting, so focus never reaches the checkbox buttons, and there's no key for it. Add **Ctrl+Enter** to tick or untick the current item (Notion and several to-do apps use it; see the research file), calling the existing `toggleRow`.
3. **No Ctrl+N in the Dashboard.** The sidebar's New note button has no key of its own inside the app. Ctrl+N → `invoke('create_note')`.
4. **Ctrl+X line-cut checks `event.key === 'x'`**, so it does nothing with Caps Lock on (`'X'`) or on a non-Latin layout (Russian gives `'ч'`). Check `event.code === 'KeyX'` instead, and use `event.code` for any new letter shortcut, the way [hotkey.ts](../src/lib/hotkey.ts) already does.

---

## 3. The Settings scrollbar

### What's wrong

[SettingsView.svelte:84](../src/lib/ui/SettingsView.svelte:84) is a plain `overflow-auto`, so WebView2 draws Windows' own scrollbar, arrows and all (screenshots [12](screenshots/12-settings-dark-top.jpg), [14](screenshots/14-settings-light.jpg)). The Dashboard list at [+page.svelte:301](../src/routes/+page.svelte:301) has the same problem as soon as there are more notes than fit; only note bodies use the custom `scrollbar-note`.

### The fix

`scrollbar-note` ([layout.css:77](../src/routes/layout.css:77)) paints its thumb in `--note-header`, a wash meant for paper, which would be close to invisible on the canvas. Add a sibling utility in [layout.css](../src/routes/layout.css) for the app's own surfaces:

```css
/* The Dashboard's scrollers (Settings, the note list): a slim thumb, no arrows,
   no track. Like scrollbar-note, it relies on scrollbar-width and
   scrollbar-color staying unset. */
@utility scrollbar-app {
	&::-webkit-scrollbar {
		width: 12px;
		height: 12px;
	}
	&::-webkit-scrollbar-track,
	&::-webkit-scrollbar-corner {
		background: transparent;
	}
	&::-webkit-scrollbar-thumb {
		/* 4px of transparent border leaves a 4px thumb inside a 12px hit area. */
		border: 4px solid transparent;
		border-radius: 9999px;
		/* Visible at rest (1.8:1 light, 2:1 dark); hairline-strong would be 1.3:1. */
		background: color-mix(in srgb, var(--ink-subtle) 45%, transparent) padding-box;
		min-height: 40px;
	}
	&::-webkit-scrollbar-thumb:hover,
	&::-webkit-scrollbar-thumb:active {
		border-width: 3px;
		background: var(--ink-subtle) padding-box;
	}
}
```

`--ink-subtle` has light and dark values in [tokens.css](../src/lib/styles/tokens.css), so the thumb follows the theme. Styling `::-webkit-scrollbar` at all removes the arrow buttons; no `::-webkit-scrollbar-button` rule is needed. The minimum height keeps a thumb you can grab when the note list is long. Check it once under a Windows Contrast theme; if the thumb disappears, add a `forced-colors` rule using `CanvasText`.

The note scrollbar has the opposite problem: its thumb at rest is the header wash, 1.1:1 on the paper, so nothing shows that a note scrolls. [D-07](01-design-and-ux.md#d-07-the-note-header-strip-and-scrollbar-are-almost-invisible) proposes note ink at 30%. It's worth doing in the same change, since it's the same kind of rule.

Apply it to `SettingsView.svelte:84` and `+page.svelte:301`. Add a `scrollbar-app` entry to DESIGN.md beside the note scrollbar, since DESIGN.md is the source of truth for anything visual.

Optional: in Settings the scroller is the whole main area, so the bar sits against the window's right edge while the content is a 560px column in the middle. That's normal for a settings page (Windows Settings does the same) and fine to keep.

---

## 4. The Design and Storage links in the sidebar

Already done. The links render only under `{#if dev && !collapsed}` ([Sidebar.svelte:68](../src/lib/ui/Sidebar.svelte:68)), with `dev` from `$app/env`. Both pages also refuse to load outside dev: [dev/design/+page.ts](../src/routes/dev/design/+page.ts) and [dev/storage/+page.ts](../src/routes/dev/storage/+page.ts) throw a 404 when `!dev`. Look once at the sidebar in the installed 1.0 build, then move the item to Resolved.

---

## Already resolved items, checked

The "Resolved" items in THOUGHTS.md hold up in the code:

- Ctrl+Alt+N and Dashboard Open bring the note forward: `wantsFocus` in [note/[id]/+page.svelte:184](../src/routes/note/[id]/+page.svelte:184) focuses it and raises a desktop note with `setNoteRaised(true)`.
- Default colour for new notes: Settings → New notes → Colour.
- Font size: Settings → Appearance → Note text size (12 / 14 / 16 px), applied to every note.
