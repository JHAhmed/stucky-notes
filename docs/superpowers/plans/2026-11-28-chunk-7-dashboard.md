# Chunk 7: Dashboard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The main window becomes the Dashboard. It has a sidebar that collapses to an icon rail, and a list of every note with search, an All / Visible / Hidden filter, show/hide and Trash. Clicking a note opens an editor pane beside the list, and a Trash view offers restore and delete. The window gets a native frame with Mica on trial.

**Architecture:**

- One page at `/` holds the whole Dashboard. A `view` state switches between Notes and Trash; there are no sub-routes, so the sidebar's collapse rule lives in one place.
- The list, filter, time and collapse rules are pure functions in `src/lib/dashboard.ts`, with tests.
- **Components** go in `src/lib/ui/`: `Kbd`, `Segmented`, `SearchInput`, `NavItem`, `Sidebar`, `NoteRow`, `NotePane`, `Dialog`.
- **Saving.** The pane edits through the same `RowEditor` as a note window and saves the same way as a note window (`updateNote` + `announceChange`). Other windows' changes arrive through `onNoteChanged`.

**Tech Stack:** SvelteKit (static SPA), Svelte 5 runes, `svelte/reactivity/window` (`innerWidth`), Tailwind v4 tokens from DESIGN.md, MageIcons, Tauri 2.12 window effects (Mica).

**Spec:**

- [What the Dashboard and Settings windows hold](../../wayfinder/tickets/dashboard-and-settings.md)
- [Editing a note from the Dashboard](../../wayfinder/tickets/dashboard-editing.md)
- DESIGN.md: App windows, Dashboard, Navigation, Inputs, Translucency, Responsive behaviour
- Decisions from 2026-11-28 (this plan):
  - **Sidebar:** it collapses to a 52px icon rail. A toggle button collapses it any time. It also collapses by itself when the editor pane is open and the window is narrower than 1040px, and comes back when the pane closes (unless you collapsed it yourself).
  - **Pane:** it always sits beside the list. At 720px with the rail, the list keeps about 330px.
  - **Mica:** try it, and drop it if it makes text harder to read or misbehaves.
  - **Search:** looks through all of a note's text, including checklist tasks.

## Global Constraints

- MageIcons only, from `~icons/mage/<name>`. No Unicode symbols or emoji anywhere, including separators.
- Interface text is Google Sans Flex (the default). No Parkinsans in the Dashboard, except inside the paper pane (`type-note-body`, as in note windows).
- Use the tokens: `bg-canvas`, `bg-surface`, `bg-fill`, `shadow-card`, `shadow-sunken`, `shadow-raised`, `shadow-floating`, `text-ink(-muted|-subtle|-disabled)`, `text-accent-ink`, `border-hairline(-strong)`, `rounded-xs…xl`, and the `type-*` utilities.
- **Motion:** 120ms ease-out on hover and press colours. Nothing animates on load, and the sidebar width changes instantly.
- **Sizes:** the Dashboard opens at 1040 × 640, with a minimum of 720 × 480.
- **Swatches** use the light paper colour in both themes.
- Run the Svelte autofixer on every component. The checks are `bun run check`, `bunx eslint .`, `bunx prettier --check src`, `bun run test`, plus clippy and `cargo fmt --check` for Rust.

## Files

| File                                        | Responsibility                                                                               |
| ------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `src/lib/dashboard.ts` (+ test)             | `firstLine`, `matchesSearch`, `filterNotes`, `formatTime`, `sidebarCollapsed`, `compactRows` |
| `src/lib/styles/tokens.css` (modify)        | `--swatch-*`: light paper colours in both themes                                             |
| `src/lib/ui/Kbd.svelte`                     | Keys as raised `kbd` elements                                                                |
| `src/lib/ui/Segmented.svelte`               | The sunken track with a raised selected option                                               |
| `src/lib/ui/SearchInput.svelte`             | Sunken search field with the `search` icon and Ctrl F keys                                   |
| `src/lib/ui/NavItem.svelte`                 | A sidebar nav row; icon only in the rail                                                     |
| `src/lib/ui/Sidebar.svelte`                 | Wordmark, toggle, nav, New note                                                              |
| `src/lib/ui/NoteRow.svelte`                 | One 44px list row                                                                            |
| `src/lib/ui/NotePane.svelte`                | The paper editor pane                                                                        |
| `src/lib/ui/Dialog.svelte`                  | A confirm dialog on a scrim                                                                  |
| `src/lib/editor/RowEditor.svelte` (modify)  | A `readonly` prop, for Trash                                                                 |
| `src/routes/+page.svelte` (rewrite)         | The Dashboard                                                                                |
| `src-tauri/src/app_windows.rs` (modify)     | Size, minimum, Mica                                                                          |
| `src-tauri/src/notes.rs`, `lib.rs` (modify) | `create_note` command for the New note button                                                |

---

### Task 1: Dashboard logic

**Files:**

- Create: `src/lib/dashboard.ts`, `src/lib/dashboard.test.ts`

**Interfaces:**

- Produces:
  - `type Show = 'all' | 'visible' | 'hidden'`
  - `firstLine(note: Note): string`
  - `matchesSearch(note: Note, query: string): boolean`
  - `filterNotes(notes: Note[], show: Show, query: string): Note[]`
  - `formatTime(ms: number, now: number): string`
  - `sidebarCollapsed(byYou: boolean, paneOpen: boolean, width: number): boolean`
  - `compactRows(width: number, paneOpen: boolean): boolean`

- [ ] **Step 1: Write the failing tests**

`src/lib/dashboard.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import {
	compactRows,
	filterNotes,
	firstLine,
	formatTime,
	matchesSearch,
	sidebarCollapsed
} from './dashboard';
import type { Note } from './notes';

function note(changes: Partial<Note>): Note {
	return {
		id: 'a',
		kind: 'text',
		content: '',
		color: 'yellow',
		layer: 'desktop',
		visible: true,
		x: null,
		y: null,
		width: null,
		height: null,
		scale: null,
		homeX: null,
		homeY: null,
		homeMonitor: null,
		createdAt: 0,
		updatedAt: 0,
		deletedAt: null,
		...changes
	};
}

describe('firstLine', () => {
	it('is the first non-empty line of a text note', () => {
		expect(firstLine(note({ content: '\n  Groceries \nmilk' }))).toBe('Groceries');
	});

	it('is the first task of a checklist, without its box', () => {
		const content = '- [x] Book flights\n- [ ] Pack';
		expect(firstLine(note({ kind: 'checklist', content }))).toBe('Book flights');
	});

	it('is empty for an empty note', () => {
		expect(firstLine(note({ content: '' }))).toBe('');
	});
});

describe('matchesSearch', () => {
	it('matches any line, ignoring case', () => {
		expect(matchesSearch(note({ content: 'Groceries\nOat MILK' }), 'milk')).toBe(true);
	});

	it('matches checklist task text but not the box syntax', () => {
		const checklist = note({ kind: 'checklist', content: '- [ ] Pack\n  - [x] Socks' });
		expect(matchesSearch(checklist, 'socks')).toBe(true);
		expect(matchesSearch(checklist, '[x]')).toBe(false);
	});

	it('matches everything for a blank query', () => {
		expect(matchesSearch(note({ content: 'x' }), '  ')).toBe(true);
	});
});

describe('filterNotes', () => {
	const shown = note({ id: 'shown', content: 'Alpha' });
	const hidden = note({ id: 'hidden', content: 'Beta', visible: false });

	it('keeps both for All', () => {
		expect(filterNotes([shown, hidden], 'all', '')).toEqual([shown, hidden]);
	});

	it('keeps visible or hidden notes only', () => {
		expect(filterNotes([shown, hidden], 'visible', '')).toEqual([shown]);
		expect(filterNotes([shown, hidden], 'hidden', '')).toEqual([hidden]);
	});

	it('applies the search too', () => {
		expect(filterNotes([shown, hidden], 'all', 'bet')).toEqual([hidden]);
	});
});

describe('formatTime', () => {
	const now = new Date(2026, 10, 28, 15, 30).getTime();

	it('shows the time for today', () => {
		expect(formatTime(new Date(2026, 10, 28, 9, 5).getTime(), now)).toBe('09:05');
	});

	it('says Yesterday for yesterday', () => {
		expect(formatTime(new Date(2026, 10, 27, 23, 0).getTime(), now)).toBe('Yesterday');
	});

	it('shows day and month this year, and the year before that', () => {
		expect(formatTime(new Date(2026, 2, 4).getTime(), now)).toBe('4 Mar');
		expect(formatTime(new Date(2025, 11, 31).getTime(), now)).toBe('31 Dec 2025');
	});
});

describe('sidebarCollapsed', () => {
	it('follows your choice', () => {
		expect(sidebarCollapsed(true, false, 1400)).toBe(true);
		expect(sidebarCollapsed(false, false, 800)).toBe(false);
	});

	it('collapses for the pane in a narrow window only', () => {
		expect(sidebarCollapsed(false, true, 1039)).toBe(true);
		expect(sidebarCollapsed(false, true, 1040)).toBe(false);
	});
});

describe('compactRows', () => {
	it('is compact below 860px, or below 1180px with the pane open', () => {
		expect(compactRows(859, false)).toBe(true);
		expect(compactRows(860, false)).toBe(false);
		expect(compactRows(1179, true)).toBe(true);
		expect(compactRows(1180, true)).toBe(false);
	});
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `bun run test -- dashboard`. Expected: FAIL, because `./dashboard` doesn't exist yet.

- [ ] **Step 3: Write `src/lib/dashboard.ts`**

```ts
import type { Note } from './notes';
import { parseRows } from './rows';

export type Show = 'all' | 'visible' | 'hidden';

// DESIGN.md: the pane needs room, so the sidebar folds to a rail below this.
const PANE_ROOM = 1040;

function lines(note: Note): string[] {
	return parseRows(note.content, note.kind).map((row) => row.text.trim());
}

/** What a list row shows: the first line with any words on it. */
export function firstLine(note: Note): string {
	return lines(note).find((line) => line !== '') ?? '';
}

/** Search looks through every line, checklist tasks included, ignoring case. */
export function matchesSearch(note: Note, query: string): boolean {
	const wanted = query.trim().toLowerCase();
	if (wanted === '') return true;
	return lines(note).some((line) => line.toLowerCase().includes(wanted));
}

export function filterNotes(notes: Note[], show: Show, query: string): Note[] {
	return notes.filter(
		(note) =>
			(show === 'all' || note.visible === (show === 'visible')) && matchesSearch(note, query)
	);
}

function sameDay(a: Date, b: Date): boolean {
	return a.toDateString() === b.toDateString();
}

/** Today: "09:05". Yesterday: "Yesterday". This year: "4 Mar". Older: "31 Dec 2025". */
export function formatTime(ms: number, now: number): string {
	const date = new Date(ms);
	const today = new Date(now);
	const yesterday = new Date(now);
	yesterday.setDate(today.getDate() - 1);

	if (sameDay(date, today)) {
		return date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
	}
	if (sameDay(date, yesterday)) return 'Yesterday';
	const options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' };
	if (date.getFullYear() !== today.getFullYear()) options.year = 'numeric';
	return date.toLocaleDateString('en-GB', options);
}

/** Collapsed if you collapsed it, or while the pane needs the room. */
export function sidebarCollapsed(byYou: boolean, paneOpen: boolean, width: number): boolean {
	return byYou || (paneOpen && width < PANE_ROOM);
}

/** DESIGN.md: rows drop the time and shrink the layer chip when the list is narrow. */
export function compactRows(width: number, paneOpen: boolean): boolean {
	return paneOpen ? width < 1180 : width < 860;
}
```

- [ ] **Step 4: Run the tests**

Run: `bun run test`. Expected: all pass (75 earlier plus the new ones).

- [ ] **Step 5: Commit**

```bash
git add src/lib/dashboard.ts src/lib/dashboard.test.ts
git commit -m "Dashboard rules: first line, search, filter, time, sidebar collapse"
```

---

### Task 2: The Dashboard window and its shell

**Tauri concepts:**

- **Window size limits.** `min_inner_size` stops Windows from resizing the window below a size. Inner size excludes the native title bar.
- **App commands from a page.** The New note button calls a new `create_note` command. It reuses `notes::new_note`, which opens the note at the cursor.

**Files:**

- Modify: `src-tauri/src/app_windows.rs`, `src-tauri/src/notes.rs`, `src-tauri/src/lib.rs`
- Modify: `src/lib/styles/tokens.css`, `src/routes/layout.css`
- Create: `src/lib/ui/Kbd.svelte`, `src/lib/ui/NavItem.svelte`, `src/lib/ui/Sidebar.svelte`
- Rewrite: `src/routes/+page.svelte`

**Interfaces:**

- Produces:
  - `type View = 'notes' | 'trash'` (exported from `Sidebar.svelte`'s module script)
  - The `create_note` command

- [ ] **Step 1: Rust**

In `app_windows.rs`, the main window builder becomes:

```rust
    let built = WebviewWindowBuilder::new(&app, "main", WebviewUrl::default())
      .title("Stucky Notes")
      .inner_size(1040.0, 640.0)
      .min_inner_size(720.0, 480.0)
      .center()
      .build();
```

In `notes.rs`:

```rust
/// The Dashboard's New note button: the same as Ctrl+Alt+N.
#[tauri::command]
pub fn create_note(app: AppHandle) {
  new_note(&app);
}
```

Add `notes::create_note` to `generate_handler!` in `lib.rs`.

- [ ] **Step 2: Swatch colours**

DESIGN.md says list swatches use the light paper colour in both themes, but `--paper-*` changes in dark mode.

- In `tokens.css`, in the first `:root` block only, after the paper colours:

```css
/* List swatches: always the light paper, so a colour reads the same in both themes. */
--swatch-yellow: #fde68a;
--swatch-mint: #bbf7d0;
--swatch-sky: #bae6fd;
--swatch-pink: #fbcfe8;
--swatch-lilac: #ddd6fe;
--swatch-peach: #fed7aa;
```

- `layout.css` needs no change, because rows use `style:background="var(--swatch-{color})"` directly.

- [ ] **Step 3: `src/lib/ui/Kbd.svelte`**

```svelte
<script lang="ts">
	// DESIGN.md kbd: one raised key per element, 4px apart. Never "Ctrl+Alt+N" as text.
	let { keys }: { keys: string[] } = $props();
</script>

<span class="inline-flex gap-1">
	{#each keys as key (key)}
		<kbd
			class="inline-grid h-5 min-w-5 place-items-center rounded-xs border border-b-2 border-hairline-strong bg-linear-to-b from-raised-top to-raised-bottom px-1 type-kbd text-ink-subtle shadow-raised">
			{key}
		</kbd>
	{/each}
</span>
```

- [ ] **Step 4: `src/lib/ui/NavItem.svelte`**

```svelte
<script lang="ts">
	import type { Component } from 'svelte';

	type Props = {
		label: string;
		icon: Component;
		selected: boolean;
		count?: number;
		// In the rail only the icon shows; the label becomes the tooltip.
		collapsed: boolean;
		onclick: () => void;
	};

	let { label, icon: Icon, selected, count, collapsed, onclick }: Props = $props();
</script>

<button
	type="button"
	aria-current={selected ? 'page' : undefined}
	aria-label={collapsed ? label : undefined}
	title={collapsed ? label : undefined}
	class={[
		'flex h-8.5 w-full items-center gap-2.5 rounded-md type-body transition duration-120 ease-out',
		collapsed ? 'justify-center' : 'px-2.5',
		selected ? 'bg-surface text-ink shadow-card' : 'text-ink-muted hover:bg-fill hover:text-ink'
	]}
	{onclick}>
	<Icon class="size-4 shrink-0" />
	{#if !collapsed}
		<span class="flex-1 text-left">{label}</span>
		{#if count !== undefined}
			<span class="type-caption text-ink-subtle tabular-nums">{count}</span>
		{/if}
	{/if}
</button>
```

If `svelte-check` rejects passing a `~icons/...` import as `Component`, type the prop as `typeof import('~icons/mage/note-text').default` instead.

- [ ] **Step 5: `src/lib/ui/Sidebar.svelte`**

```svelte
<script lang="ts" module>
	export type View = 'notes' | 'trash';
</script>

<script lang="ts">
	import { dev } from '$app/env';
	import { resolve } from '$app/paths';
	import Button from './Button.svelte';
	import IconButton from './IconButton.svelte';
	import Kbd from './Kbd.svelte';
	import NavItem from './NavItem.svelte';
	import LayoutLeftIcon from '~icons/mage/layout-left';
	import NoteTextIcon from '~icons/mage/note-text';
	import PlusIcon from '~icons/mage/plus';
	import TrashIcon from '~icons/mage/trash';

	type Props = {
		view: View;
		collapsed: boolean;
		noteCount: number;
		trashCount: number;
		onview: (view: View) => void;
		ontoggle: () => void;
		onnew: () => void;
	};

	let { view, collapsed, noteCount, trashCount, onview, ontoggle, onnew }: Props = $props();
</script>

<!-- DESIGN.md: 196px on the canvas, or a 52px rail. Settings joins the nav in chunk 8. -->
<aside class={['flex shrink-0 flex-col gap-4 px-2 pt-2 pb-3', collapsed ? 'w-13' : 'w-49']}>
	<div class={['flex h-8 items-center', collapsed ? 'justify-center' : 'justify-between pl-2.5']}>
		{#if !collapsed}<span class="type-wordmark-sm">Stucky</span>{/if}
		<IconButton
			label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
			aria-expanded={!collapsed}
			onclick={ontoggle}>
			<LayoutLeftIcon class="size-4" />
		</IconButton>
	</div>

	<nav class="flex flex-col gap-0.5">
		<NavItem
			label="Notes"
			icon={NoteTextIcon}
			selected={view === 'notes'}
			count={noteCount}
			{collapsed}
			onclick={() => onview('notes')} />
		<NavItem
			label="Trash"
			icon={TrashIcon}
			selected={view === 'trash'}
			count={trashCount}
			{collapsed}
			onclick={() => onview('trash')} />
	</nav>

	<div class="mt-auto flex flex-col gap-2">
		{#if dev && !collapsed}
			<div class="flex gap-3 px-2.5 type-caption">
				<a class="text-accent-ink underline underline-offset-2" href={resolve('/dev/design')}>
					Design
				</a>
				<a class="text-accent-ink underline underline-offset-2" href={resolve('/dev/storage')}>
					Storage
				</a>
			</div>
		{/if}
		{#if collapsed}
			<Button
				variant="primary"
				class="px-0"
				aria-label="New note"
				title="New note (Ctrl Alt N)"
				onclick={onnew}>
				<PlusIcon class="size-4" />
			</Button>
		{:else}
			<Button variant="primary" onclick={onnew}><PlusIcon class="size-4" /> New note</Button>
			<div class="flex justify-center"><Kbd keys={['Ctrl', 'Alt', 'N']} /></div>
		{/if}
	</div>
</aside>
```

- [ ] **Step 6: The page shell**

Rewrite `src/routes/+page.svelte` with the shell only. Task 3 fills in the card:

```svelte
<script lang="ts">
	import { invoke } from '@tauri-apps/api/core';
	import { innerWidth } from 'svelte/reactivity/window';
	import { sidebarCollapsed } from '#lib/dashboard.ts';
	import Sidebar, { type View } from '#lib/ui/Sidebar.svelte';

	let view: View = $state('notes');
	// Your own choice, remembered on this PC. Settings (chunk 8) has the real store.
	let collapsedByYou = $state(readCollapsed());
	let paneOpen = $state(false);
	const width = $derived(innerWidth.current ?? 1040);
	const collapsed = $derived(sidebarCollapsed(collapsedByYou, paneOpen, width));

	function readCollapsed(): boolean {
		try {
			return localStorage.getItem('sidebar-collapsed') === 'true';
		} catch {
			return false;
		}
	}

	function toggleSidebar() {
		// Expanding while the pane forced it shut clears your choice too.
		collapsedByYou = !collapsed;
		try {
			localStorage.setItem('sidebar-collapsed', String(collapsedByYou));
		} catch {
			// Storage blocked: the choice lasts until the window closes.
		}
	}
</script>

<div class="flex h-screen bg-canvas text-ink">
	<Sidebar
		{view}
		{collapsed}
		noteCount={0}
		trashCount={0}
		onview={(next: View) => (view = next)}
		ontoggle={toggleSidebar}
		onnew={() => void invoke('create_note')} />
	<main class="mr-2 mb-2 flex min-w-0 flex-1 gap-2 pt-2">
		<section class="flex min-w-0 flex-1 flex-col rounded-lg bg-surface shadow-card"></section>
	</main>
</div>
```

Expanding while the pane has forced the rail sets `collapsedByYou = false`, but the pane rule still holds the rail shut. That's correct: a narrow window with the pane open has no room.

- [ ] **Step 7: Check and commit**

Autofixer on the three components and the page, then the checks, then clippy and fmt. In `bun tauri dev`, the tray's Dashboard item opens a 1040 × 640 window that can't shrink below 720 × 480. The toggle switches between the sidebar and the rail, and the choice survives closing and reopening the window. New note opens a note at the cursor.

```bash
git add src src-tauri
git commit -m "Dashboard shell: window size, sidebar with a collapsible rail, New note"
```

---

### Task 3: The notes list

**Files:**

- Create: `src/lib/ui/Segmented.svelte`, `src/lib/ui/SearchInput.svelte`, `src/lib/ui/NoteRow.svelte`
- Modify: `src/routes/+page.svelte`

**Interfaces:**

- Consumes: Task 1's functions; `listNotes`, `listTrash`, `updateNote`, `trashNote`, `restoreNote`, `deleteForever`, `emptyTrash`; `openNoteWindow`, `closeNoteWindow`; `announceChange`, `onNoteChanged`.

- [ ] **Step 1: `src/lib/ui/Segmented.svelte`**

```svelte
<script lang="ts" generics="T extends string">
	type Props = { label: string; options: { value: T; label: string }[]; value: T };

	let { label, options, value = $bindable() }: Props = $props();
</script>

<!-- DESIGN.md segmented: a sunken track with the selected option raised. -->
<div
	role="radiogroup"
	aria-label={label}
	class="flex gap-0.5 rounded-md border border-hairline bg-surface-sunken p-0.5 shadow-sunken">
	{#each options as option (option.value)}
		<button
			type="button"
			role="radio"
			aria-checked={value === option.value}
			class={[
				'h-6 rounded-sm border px-2.5 type-button transition duration-120 ease-out',
				value === option.value
					? 'border-hairline-strong bg-linear-to-b from-raised-top to-raised-bottom text-ink shadow-raised'
					: 'border-transparent text-ink-muted hover:text-ink'
			]}
			onclick={() => (value = option.value)}>
			{option.label}
		</button>
	{/each}
</div>
```

- [ ] **Step 2: `src/lib/ui/SearchInput.svelte`**

```svelte
<script lang="ts">
	import Kbd from './Kbd.svelte';
	import SearchIcon from '~icons/mage/search';

	type Props = { value: string; input?: HTMLInputElement };

	let { value = $bindable(), input = $bindable() }: Props = $props();
</script>

<label
	class="flex h-8 w-56 items-center gap-2 rounded-md border border-hairline bg-surface-sunken px-2.5 shadow-sunken focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus-ring">
	<SearchIcon class="size-4 shrink-0 text-ink-subtle" />
	<input
		bind:this={input}
		bind:value
		type="search"
		aria-label="Search notes"
		placeholder="Search"
		class="min-w-0 flex-1 bg-transparent type-body text-ink outline-none placeholder:text-ink-subtle" />
	{#if value === ''}<Kbd keys={['Ctrl', 'F']} />{/if}
</label>
```

- [ ] **Step 3: `src/lib/ui/NoteRow.svelte`**

```svelte
<script lang="ts">
	import { firstLine, formatTime } from '../dashboard';
	import type { Note } from '../notes';
	import IconButton from './IconButton.svelte';
	import ChecklistNoteIcon from '~icons/mage/checklist-note';
	import EyeIcon from '~icons/mage/eye';
	import EyeOffIcon from '~icons/mage/eye-off';
	import NoteTextIcon from '~icons/mage/note-text';
	import PinFillIcon from '~icons/mage/pin-fill';
	import ReloadReverseIcon from '~icons/mage/reload-reverse';
	import StackIcon from '~icons/mage/stack';
	import TrashIcon from '~icons/mage/trash';
	import Trash2Icon from '~icons/mage/trash-2';

	type Props = {
		note: Note;
		selected: boolean;
		// Trash rows restore or delete; note rows show/hide or trash.
		inTrash: boolean;
		compact: boolean;
		now: number;
		onselect: () => void;
		onvisible: () => void;
		ontrash: () => void;
		onrestore: () => void;
		ondelete: () => void;
	};

	let {
		note,
		selected,
		inTrash,
		compact,
		now,
		onselect,
		onvisible,
		ontrash,
		onrestore,
		ondelete
	}: Props = $props();

	const line = $derived(firstLine(note));
	// DESIGN.md: hidden notes stay listed at 45% on the text and swatch.
	const faded = $derived(!note.visible && !inTrash && 'opacity-45');
	const time = $derived(
		formatTime(inTrash ? (note.deletedAt ?? note.updatedAt) : note.updatedAt, now)
	);
</script>

<li
	class={[
		'flex h-11 items-center gap-2 border-b border-hairline pr-2 transition-colors duration-120 ease-out',
		selected ? 'bg-fill' : 'hover:bg-fill'
	]}>
	<button
		type="button"
		aria-pressed={selected}
		class="flex h-full min-w-0 flex-1 items-center gap-3 pl-4 text-left outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring"
		onclick={onselect}>
		<span
			class={['size-3 shrink-0 rounded-xs shadow-[0_0_0_1px_rgba(0,0,0,0.08)]', faded]}
			style:background="var(--swatch-{note.color})"></span>
		<span class="shrink-0 text-ink-subtle">
			{#if note.kind === 'checklist'}<ChecklistNoteIcon class="size-4" />{:else}<NoteTextIcon
					class="size-4" />{/if}
		</span>
		<span
			class={['min-w-0 flex-1 truncate type-body', line ? 'text-ink' : 'text-ink-subtle', faded]}>
			{line || 'Empty note'}
		</span>
		<span
			class="flex shrink-0 items-center gap-1 type-caption text-ink-subtle"
			title={compact ? (note.layer === 'top' ? 'On top' : 'On desktop') : undefined}>
			{#if note.layer === 'top'}
				<PinFillIcon class="size-3.5 text-accent-ink" />
				{#if !compact}On top{/if}
			{:else}
				<StackIcon class="size-3.5" />
				{#if !compact}On desktop{/if}
			{/if}
		</span>
		{#if !compact}
			<span class="w-18 shrink-0 text-right type-caption text-ink-subtle tabular-nums">{time}</span>
		{/if}
	</button>
	{#if inTrash}
		<IconButton label="Restore" onclick={onrestore}>
			<ReloadReverseIcon class="size-4" />
		</IconButton>
		<IconButton label="Delete forever" tone="danger" onclick={ondelete}>
			<Trash2Icon class="size-4" />
		</IconButton>
	{:else}
		<IconButton label={note.visible ? 'Hide' : 'Show'} onclick={onvisible}>
			{#if note.visible}<EyeIcon class="size-4" />{:else}<EyeOffIcon class="size-4" />{/if}
		</IconButton>
		<IconButton label="Move to Trash" onclick={ontrash}><TrashIcon class="size-4" /></IconButton>
	{/if}
</li>
```

The eye icon shows the current state, as DESIGN.md's icon map pairs `eye` with visible and `eye-off` with hidden. The label says what a click does.

- [ ] **Step 4: The list in the page**

Extend the page's script:

```ts
import { onMount } from 'svelte';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { db } from '#lib/db.ts';
import { compactRows, filterNotes, sidebarCollapsed, type Show } from '#lib/dashboard.ts';
import { listNotes, listTrash, restoreNote, trashNote, updateNote, type Note } from '#lib/notes.ts';
import { closeNoteWindow, openNoteWindow } from '#lib/note-window.ts';
import { announceChange, onNoteChanged } from '#lib/sync.ts';
import Kbd from '#lib/ui/Kbd.svelte';
import NoteRow from '#lib/ui/NoteRow.svelte';
import SearchInput from '#lib/ui/SearchInput.svelte';
import Segmented from '#lib/ui/Segmented.svelte';

let notes: Note[] = $state([]);
let trash: Note[] = $state([]);
let show: Show = $state('all');
let query = $state('');
let search: HTMLInputElement | undefined = $state();
let now = $state(Date.now());

const rows = $derived(
	view === 'notes' ? filterNotes(notes, show, query) : filterNotes(trash, 'all', query)
);
const compact = $derived(compactRows(width, paneOpen));

async function load() {
	[notes, trash] = await Promise.all([listNotes(db), listTrash(db)]);
	now = Date.now();
}

// Show opens the note's window and brings it forward; Hide closes it.
async function toggleVisible(note: Note) {
	const visible = !note.visible;
	await updateNote(db, note.id, { visible });
	await (visible ? openNoteWindow(note.id, true) : closeNoteWindow(note.id));
	await announceChange(note.id);
	await load();
}

async function moveToTrash(note: Note) {
	await closeNoteWindow(note.id);
	await trashNote(db, note.id);
	await announceChange(note.id);
	await load();
}

async function restore(note: Note) {
	await restoreNote(db, note.id);
	// A restored note comes back as it was: visible notes reopen.
	if (note.visible) await openNoteWindow(note.id);
	await announceChange(note.id);
	await load();
}

function onkeydown(event: KeyboardEvent) {
	if (event.ctrlKey && event.key.toLowerCase() === 'f') {
		event.preventDefault();
		search?.focus();
	}
}

onMount(() => {
	void load();
	const stop = onNoteChanged(() => void load());
	return () => void stop.then((unlisten) => unlisten());
});
```

`getCurrentWindow` is used in Task 4. Add it then, if ESLint complains about an unused import now.

Pass `noteCount={notes.length}` and `trashCount={trash.length}` to the Sidebar, and add `<svelte:window {onkeydown} />`. Fill the card:

```svelte
<section class="flex min-w-0 flex-1 flex-col rounded-lg bg-surface shadow-card">
	<header
		class="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-hairline px-4">
		<h1 class="type-title">{view === 'notes' ? 'Notes' : 'Trash'}</h1>
		<div class="flex items-center gap-2">
			<SearchInput bind:value={query} bind:input={search} />
			{#if view === 'notes'}
				<Segmented
					label="Show"
					bind:value={show}
					options={[
						{ value: 'all', label: 'All' },
						{ value: 'visible', label: 'Visible' },
						{ value: 'hidden', label: 'Hidden' }
					]} />
			{/if}
		</div>
	</header>
	{#if rows.length > 0}
		<ul class="min-h-0 flex-1 overflow-auto">
			{#each rows as note (note.id)}
				<NoteRow
					{note}
					{compact}
					{now}
					selected={false}
					inTrash={view === 'trash'}
					onselect={() => {}}
					onvisible={() => void toggleVisible(note)}
					ontrash={() => void moveToTrash(note)}
					onrestore={() => void restore(note)}
					ondelete={() => {}} />
			{/each}
		</ul>
	{:else}
		<p class="m-auto flex items-center gap-1.5 px-6 text-center type-body text-ink-muted">
			{#if query.trim()}
				No notes match "{query.trim()}".
			{:else if view === 'trash'}
				Notes you move to the Trash appear here.
			{:else if notes.length === 0}
				Press <Kbd keys={['Ctrl', 'Alt', 'N']} /> to make your first note.
			{:else}
				No {show} notes.
			{/if}
		</p>
	{/if}
</section>
```

Tasks 4 and 5 wire `onselect` and `ondelete`.

- [ ] **Step 5: Check and commit**

Autofixer on the three new components and the page, then the checks. In `bun tauri dev`:

- Every note is listed, newest change first, with swatch, kind, first line, layer chip and time.
- Hidden notes are faded. The filter and search narrow the list, and Ctrl+F jumps to search.
- Hide closes a note's window and fades its row. Show reopens the window in front. Trash removes the row, closes the window, and the Trash count goes up.
- Changing a note in its own window updates its row.
- At 860px the time column goes and the chip shrinks to its icon.

```bash
git add src
git commit -m "Dashboard list: search, filter, show/hide and Trash for every note"
```

---

### Task 4: The editor pane

**Files:**

- Create: `src/lib/ui/NotePane.svelte`
- Modify: `src/lib/editor/RowEditor.svelte` (the `readonly` prop), `src/routes/+page.svelte`

**Interfaces:**

- Produces: `RowEditor`'s `readonly?: boolean` (default `false`).

- [ ] **Step 1: `readonly` in RowEditor**

- Add `readonly?: boolean` to `Props`, defaulting to `false`.
- On the row span, set `contenteditable={readonly ? 'false' : 'plaintext-only'}`.
- Add `disabled={readonly}` to the checkbox button.
- Drop `role="textbox"` and `tabindex` when read-only: `role={readonly ? undefined : 'textbox'}` and `tabindex={readonly ? undefined : 0}`.

- [ ] **Step 2: `src/lib/ui/NotePane.svelte`**

```svelte
<script lang="ts">
	import RowEditor from '../editor/RowEditor.svelte';
	import type { Note, NoteColor } from '../notes';
	import ColorPicker from './ColorPicker.svelte';
	import NoteHeaderButton from './NoteHeaderButton.svelte';
	import ChecklistNoteIcon from '~icons/mage/checklist-note';
	import MultiplyIcon from '~icons/mage/multiply';
	import NoteTextIcon from '~icons/mage/note-text';

	type Props = {
		note: Note;
		// Bumped by the page to load content another window changed.
		revision: number;
		readonly: boolean;
		oncontent: (content: string) => void;
		ontogglekind: () => void;
		onpickcolor: (color: NoteColor) => void;
		onclose: () => void;
	};

	let { note, revision, readonly, oncontent, ontogglekind, onpickcolor, onclose }: Props = $props();
</script>

<!-- DESIGN.md note-editor-pane: a paper surface like a note window, 320px,
     with no drag region, pin or hide. -->
<aside
	aria-label="Note"
	class="flex w-80 shrink-0 flex-col overflow-hidden rounded-md bg-(--paper) text-note-ink shadow-note"
	style:--paper="var(--paper-{note.color})">
	<header class="flex h-5.5 shrink-0 items-center justify-between bg-note-header px-0.5">
		<div class="flex">
			{#if !readonly}
				<NoteHeaderButton
					label={note.kind === 'text' ? 'Switch to checklist' : 'Switch to text'}
					onclick={ontogglekind}>
					{#if note.kind === 'text'}<NoteTextIcon class="size-3.5" />{:else}<ChecklistNoteIcon
							class="size-3.5" />{/if}
				</NoteHeaderButton>
				<ColorPicker value={note.color} onpick={onpickcolor} />
			{/if}
		</div>
		<NoteHeaderButton label="Close" onclick={onclose}>
			<MultiplyIcon class="size-3.5" />
		</NoteHeaderButton>
	</header>
	<div class="scrollbar-note flex-1 overflow-auto px-3.5 pt-2 pb-3.5 type-note-body">
		{#key `${note.id}:${revision}`}
			<RowEditor kind={note.kind} content={note.content} {readonly} onchange={oncontent} />
		{/key}
	</div>
</aside>
```

- [ ] **Step 3: Selection, saving and sync in the page**

```ts
import { debounce } from '#lib/note-window.ts';
import { convertContent } from '#lib/rows.ts';
import NotePane from '#lib/ui/NotePane.svelte';
import type { NoteColor, NoteChanges } from '#lib/notes.ts';

const appWindow = getCurrentWindow();
let selectedId: string | null = $state(null);
let revision = $state(0);
let focused = $state(true);
const selected = $derived(
	(view === 'notes' ? notes : trash).find((note) => note.id === selectedId)
);
```

- `paneOpen` stops being `$state` and becomes `const paneOpen = $derived(selected !== undefined);`.
- Switching view clears the selection: `onview={(next: View) => { saveContent.flush(); selectedId = null; view = next; }}`.

```ts
async function persist(id: string, changes: NoteChanges) {
	await updateNote(db, id, changes);
	await announceChange(id);
}

const saveContent = debounce(() => {
	if (selected) void persist(selected.id, { content: selected.content });
}, 300);

function select(note: Note) {
	saveContent.flush();
	selectedId = selectedId === note.id ? null : note.id;
}

function closePane() {
	saveContent.flush();
	selectedId = null;
}

function contentChanged(content: string) {
	if (!selected) return;
	selected.content = content;
	saveContent();
}

async function toggleKind() {
	if (!selected) return;
	const kind = selected.kind === 'text' ? 'checklist' : 'text';
	selected.content = convertContent(selected.content, selected.kind, kind);
	selected.kind = kind;
	revision += 1;
	saveContent.cancel();
	await persist(selected.id, { kind, content: selected.content });
}

async function pickColor(color: NoteColor) {
	if (!selected) return;
	selected.color = color;
	await persist(selected.id, { color });
}
```

The `onMount` from Task 3 becomes:

```ts
onMount(() => {
	void load();
	const stops = [
		onNoteChanged(() => {
			// Another window changed something: refresh the list, and the pane
			// too unless you're typing in it (the focused window edits).
			void load().then(() => {
				if (!focused) revision += 1;
			});
		}),
		appWindow.onFocusChanged(({ payload }) => {
			focused = payload;
			if (!payload) saveContent.flush();
		})
	];
	return () => {
		saveContent.flush();
		for (const stop of stops) void stop.then((unlisten) => unlisten());
	};
});
```

- In `onkeydown`, add: `else if (event.key === 'Escape' && selectedId) closePane();`.
- In `moveToTrash`, if `note.id === selectedId`, call `closePane()` first.
- Rows get `selected={note.id === selectedId}` and `onselect={() => select(note)}`.
- After the card section inside `<main>`:

```svelte
		{#if selected}
			<NotePane
				note={selected}
				{revision}
				readonly={view === 'trash'}
				oncontent={contentChanged}
				ontogglekind={() => void toggleKind()}
				onpickcolor={(color: NoteColor) => void pickColor(color)}
				onclose={closePane} />
		{/if}
```

- [ ] **Step 4: Check and commit**

Autofixer on `NotePane`, `RowEditor` and the page, then the checks. In `bun tauri dev`:

- Clicking a row opens the pane on the note's paper. Clicking it again, the pane's ×, or Escape closes it.
- Typing in the pane updates the note's own window, if it's open, once the Dashboard loses focus. Typing in the note window updates the pane.
- The kind toggle and colour work and reach the note window.
- At 1000px wide, opening the pane folds the sidebar to the rail, and closing it brings the sidebar back. A rail you chose stays a rail.
- With 720px and the pane open, the list stays usable.

```bash
git add src
git commit -m "Dashboard editor pane beside the list; the sidebar folds for it"
```

---

### Task 5: Trash view and confirmations

**Files:**

- Create: `src/lib/ui/Dialog.svelte`
- Modify: `src/routes/+page.svelte`

- [ ] **Step 1: `src/lib/ui/Dialog.svelte`**

```svelte
<script lang="ts">
	import Button from './Button.svelte';

	type Props = {
		open: boolean;
		title: string;
		body: string;
		confirm: string;
		onconfirm: () => void;
		// Cancel, Escape, or the dialog closing any other way.
		oncancel: () => void;
	};

	let { open, title, body, confirm, onconfirm, oncancel }: Props = $props();
	let dialog: HTMLDialogElement | undefined = $state();

	// showModal() gives focus trapping, Escape to cancel and the ::backdrop scrim.
	$effect(() => {
		if (open && !dialog?.open) dialog?.showModal();
		if (!open && dialog?.open) dialog.close();
	});
</script>

<dialog
	bind:this={dialog}
	onclose={() => {
		if (open) oncancel();
	}}
	class="m-auto w-96 rounded-xl bg-surface p-5 text-ink shadow-floating backdrop:bg-scrim">
	<h2 class="type-headline">{title}</h2>
	<p class="mt-2 type-body text-ink-muted">{body}</p>
	<div class="mt-5 flex justify-end gap-2">
		<Button onclick={oncancel}>Cancel</Button>
		<Button variant="danger" onclick={onconfirm}>{confirm}</Button>
	</div>
</dialog>
```

- [ ] **Step 2: Delete forever and Empty Trash**

In the page:

```ts
import Button from '#lib/ui/Button.svelte';
import Dialog from '#lib/ui/Dialog.svelte';
import { deleteForever, emptyTrash } from '#lib/notes.ts';

let confirming: { kind: 'one'; note: Note } | { kind: 'all' } | null = $state(null);

async function confirmed() {
	const target = confirming;
	confirming = null;
	if (!target) return;
	if (target.kind === 'one') {
		if (target.note.id === selectedId) closePane();
		await deleteForever(db, target.note.id);
	} else {
		closePane();
		await emptyTrash(db);
	}
	await announceChange('all');
	await load();
}
```

- Rows get `ondelete={() => (confirming = { kind: 'one', note })}`.
- In the card header, when `view === 'trash' && trash.length > 0`, add `<Button variant="danger" onclick={() => (confirming = { kind: 'all' })}>Empty Trash</Button>` after the search.
- At the end of the page markup:

```svelte
<Dialog
	open={confirming !== null}
	title={confirming?.kind === 'all' ? 'Empty the Trash?' : 'Delete this note forever?'}
	body={confirming?.kind === 'all'
		? `All ${trash.length} notes in the Trash will be deleted. This can't be undone.`
		: "It will be deleted, and this can't be undone."}
	confirm={confirming?.kind === 'all' ? 'Empty Trash' : 'Delete forever'}
	onconfirm={() => void confirmed()}
	oncancel={() => (confirming = null)} />
```

`confirmed()` clears `confirming` first, so the dialog closes before the delete runs and its `onclose` doesn't count as a cancel.

- [ ] **Step 3: Check and commit**

Autofixer on Dialog and the page, then the checks. In `bun tauri dev`:

- The Trash lists trashed notes with the time they were trashed. Clicking one opens a read-only pane.
- Restore puts a note back in Notes, and reopens its window if it was visible.
- Delete forever and Empty Trash ask first. Cancel and Escape do nothing. Confirming deletes.

```bash
git add src
git commit -m "Dashboard Trash: restore, delete forever and empty, with confirmation"
```

---

### Task 6: Mica, on trial

**Tauri concepts:**

- **Window effects.** `.effects(...)` asks Windows 11 to draw a material such as Mica behind a window. The page must let it show through, so the window is `transparent` and the page paints its canvas partly see-through.
- **Fallback.** When Windows' transparency effects are off, Windows itself draws Mica as a solid colour. Our translucent canvas then sits on that solid colour, which still looks finished.

**Files:**

- Modify: `src-tauri/src/app_windows.rs`, `src/routes/+page.svelte`, `src/lib/styles/tokens.css`

- [ ] **Step 1: Rust**

In the main window builder add:

```rust
      // Mica behind the sidebar and around the card (DESIGN.md: Translucency).
      .transparent(true)
      .effects(tauri::utils::config::WindowEffectsConfig {
        effects: vec![tauri::window::Effect::Mica],
        state: None,
        radius: None,
        color: None,
      })
```

If the compiler wants other paths, `tauri::window::EffectsBuilder::new().effect(tauri::window::Effect::Mica).build()` is the builder form.

- [ ] **Step 2: The see-through canvas**

In `tokens.css`, add `--canvas-mica` next to `--canvas`: `rgba(243, 243, 245, 0.72)` in the light block and `rgba(12, 12, 14, 0.6)` in both dark blocks. In the page, replace the outer `bg-canvas` with `bg-(--canvas-mica)`, and add:

```svelte
<style>
	/* Let Windows' Mica show through: the page paints its own translucent canvas. */
	:global(html),
	:global(body) {
		background: transparent;
	}
</style>
```

- [ ] **Step 3: Judge it**

Look at it in `bun tauri dev` in both themes, over a busy wallpaper and a plain one.

- Keep it if the sidebar text stays easy to read, there's no flicker or black flash on open or resize, and it falls back cleanly with transparency effects off (Settings → Personalization → Colors → Transparency effects).
- Otherwise revert Steps 1 and 2, and mark Mica dropped in Task 8.

```bash
git add src src-tauri
git commit -m "Mica behind the Dashboard"
```

---

### Task 7: The Dashboard checklist

Run in `bun tauri dev`:

1. The tray's Dashboard opens the window at 1040 × 640. It can't shrink below 720 × 480. The native title bar follows the Windows theme.
2. The sidebar shows the wordmark, Notes and Trash with counts, and New note with its keys. The toggle folds it to a rail with tooltips and back. The choice is remembered.
3. The list shows every note, newest first: swatch (the light colour, even in dark mode), kind icon, first line, layer chip, time. Hidden notes are faded.
4. All / Visible / Hidden and search (all text, checklist tasks too) narrow the list. Ctrl+F focuses search. The empty states read right.
5. Show/Hide and Move to Trash work and reach the note windows.
6. Clicking a row opens the pane. Edits there reach the note window, and edits in the note window reach the pane. The kind toggle and colour work. Escape closes it.
7. With the pane open below 1040px, the sidebar folds to the rail and comes back when the pane closes.
8. Below 860px (or 1180px with the pane), the time column hides and the chip shrinks.
9. Trash: restore, delete forever and Empty Trash, with confirmation dialogs. The pane is read-only.
10. New note in the sidebar opens a note at the cursor, in front.
11. Dark mode: switch Windows to dark and check every part.
12. Mica: kept or dropped, with the reason.

Write the results down, and fix failures before Task 8.

---

### Task 8: Record the results

**Files:**

- Modify: `docs/superpowers/plans/2026-11-27-phase-1-roadmap.md`, `DESIGN.md`, `docs/wayfinder/tickets/dashboard-editing.md`, `docs/wayfinder/tickets/dashboard-and-settings.md`

- [ ] **Step 1: Roadmap.** Start row 7's "Done when" cell with `**Done.**`. In "Open before the chunks that need them", replace the Dashboard width and Mica items with their outcomes.
- [ ] **Step 2: DESIGN.md**
  - **App windows:** the sidebar collapses to a 52px icon rail with the toggle (`layout-left`). It also folds by itself while the pane is open below 1040px.
  - **Dashboard:** the pane is no longer "draft"; it sits beside the list, which keeps about 330px at 720px.
  - **Responsive:** the 1180px compact rule with the pane.
  - **Icon map:** add "Collapse / expand sidebar: `layout-left`".
  - **Translucency:** Mica kept, with the tested opacities, or removed.
  - **Opening size:** 1040 × 640.
- [ ] **Step 3: Tickets.** At the end of `dashboard-editing.md`'s Resolution, add: "**Room for the pane** (decided 2026-11-28, chunk 7): the sidebar collapses to an icon rail, by hand or automatically while the pane is open below 1040px." At the end of `dashboard-and-settings.md`'s Resolution, add: "**Search** (chunk 7) looks through every line of a note, checklist tasks included."
- [ ] **Step 4: Commit**

```bash
bunx prettier --write docs DESIGN.md
git add docs DESIGN.md
git commit -m "Chunk 7 done; record the sidebar rail, the pane and Mica"
```
