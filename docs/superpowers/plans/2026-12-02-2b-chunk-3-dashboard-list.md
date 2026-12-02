# 2B chunk 3: Dashboard list, implementation plan

> Built step by step in-session, one task at a time. Each change gets a test that fails first, where the code can be tested. Steps use checkboxes (`- [ ]`) for tracking.

**Goal:** You can put your notes in your own order, and the Notes list works from the keyboard.

- A new sort, "Your order". In it, a row has a grip on hover; drag the grip to move the note. Alt+Up and Alt+Down move the focused row.
- Up, Down, Home and End move between rows in every list (Notes and Trash).

**Spec:** [the Phase 2 roadmap](2026-12-01-phase-2-roadmap.md), 2B chunk 3. Backlog rows L-01 and L-02 in [docs/backlog.md](../../backlog.md), from [audit 01's "Later"](../../../audit/01-design-and-ux.md#later). [audit/DECISIONS.md](../../../audit/DECISIONS.md) was read first: nothing in it covers the list's order or keys. The `position` column came in [chunk 1](2026-12-02-2b-chunk-1-migration.md).

**Not a note-window chunk.** Only the Dashboard changes, so no Win+D run.

**Not in this chunk:**

- Virtualising the list (L-01's first half): left out, your call. See Decisions.
- Where a duplicated note lands in Your order. It goes to the top like any new note.
- Dragging in the Trash, or dragging notes between the list and anything else.

## Where things stand (checked 2026-12-02)

- **Positions:** `Note.position` (a REAL, smaller comes first). Migration `0003` set every note to `-edited_at`, so Your order starts as today's "Last edited". `createNote` gives a new note `-now`, so it lands on top. `updateNote(db, id, { position })` saves one; `position` isn't one of the `EDITS`, so `editedAt` stays put and `updatedAt` moves. Backups carry it.
- **Sorts** (`src/lib/dashboard.ts`): `type Sort = 'edited' | 'created' | 'title'`, `SORTS` (the menu's options and labels), `isSort`, `sortNotes(notes, sort)`. The Dashboard keeps the sort in `localStorage` (`dashboard-sort`) and reads it back through `isSort`, so a new value needs nothing else there.
- **The sort menu** (`src/lib/ui/ListMenu.svelte`): "Sort by" lists `SORTS` as `menuitemradio`s.
- **The list** (`src/routes/+page.svelte`, lines 554–570): a `ul.scrollbar-app.overflow-auto` of `NoteRow`s, `rows` being `sortNotes(filterNotes(notes, show, query, color), sort)` for Notes and `filterNotes(trash, 'all', query)` for the Trash. No keys of its own. The page's `onkeydown` on the window handles Ctrl+F, Ctrl+N, Ctrl+Z, Ctrl+/ and Escape.
- **`focusRow(id)`** (line 191) focuses `li[data-note-id="…"] > button` after a tick, or search if the row is gone.
- **`NoteRow`** (`src/lib/ui/NoteRow.svelte`): an `li` (52px, `h-13`) holding the row's main button (`aria-pressed`, 20px start padding, `pl-5`) and the icon buttons. The selected row has a 2px accent bar at its start edge.
- **Saving a change from the list:** `toggleLayer` calls `updateNote`, `announceChange(id)`, then `load()`.
- **One statement, all or nothing:** the SQL plugin runs each `execute` on any connection in its pool, so a page-side transaction doesn't hold. `restoreNotes` writes many rows in one statement through `json_each($1)`; the same trick writes many positions.
- **Tests:** `dashboard.test.ts` (unit), `notes.test.ts` (unit, a real in-memory SQLite with the app's migrations), `NoteRow.svelte.test.ts` (Chromium; it imports `layout.css`). No test renders the Dashboard page; the list moves into its own component so it can have one.

## Decisions

Yours, from the questions (2026-12-02):

- **No virtualising, for now.** Every row stays in the page. The roadmap's "the list is virtualised" is dropped for 1.2 and the backlog row says so. Revisit only if a real list gets slow.
- **Drag only in "Your order".** The other sorts don't drag, so your order never changes by surprise.
- **A grip on hover** picks a row up, not the whole row.
- **Alt+Up and Alt+Down** move the focused row, the same keys that move a line in a note.

Mine, small enough to state rather than ask. Say if you want any of them different.

- **"Your order" is last in "Sort by"**, after A–Z. "Last edited" stays the default.
- **Ties** (two notes with the same position) fall back to newest edit first.
- **The grip** sits in the row's 20px start padding, so it takes no width from the name: a six-dot grip, 12px, in `{colors.ink-subtle}`, shown while the row is hovered or being dragged, with the `grab` cursor (`grabbing` while dragging) and "Drag to reorder" as its tooltip. Mouse only, like the note's resize grip: hidden from screen readers, not a tab stop. The keyboard has Alt+Up and Alt+Down. Mage has no six-dot icon, so it's two columns of Mage's `dots` path in one inline SVG, same 1.5px stroke.
- **Dragging:** the press must move 4px before the row lifts (the note header's slop). The row follows the pointer, on `{colors.surface}` with the floating shadow, above the others. The rows it passes slide out of its way (160ms ease-out, no slide under reduced motion). Near the list's top or bottom edge (32px) the list scrolls. Letting go drops it where the gap is; Escape puts it back.
- **Moving with a filter on** (Visible, Hidden, a colour, or a search) is allowed. The note goes between the two rows you dropped it between; notes the filter hides keep their places.
- **Keys on the rows**, on a row's main button: Up and Down go to the row above or below, Home and End to the first and last. Tab stays as it is (each row's buttons are tab stops). Focus moves, the selection doesn't: Enter or Space opens the pane, as now.
- **Saying what happened:** after Alt+Up or Alt+Down, a polite live region says "Moved to 3 of 12". In another sort, Alt+Up or Alt+Down says "Sort by Your order to move notes." and changes nothing.
- **Positions:** a moved note takes the midpoint between its new neighbours. When the gap between two neighbours has run out (the midpoint isn't strictly between them), every note is renumbered 0, 1, 2… in its current order, in one statement.
- **No `announceChange`** after a move. Only the Dashboard shows positions, and it updates its own list.

## Architecture

- `src/lib/dashboard.ts`:
  - `Sort` gains `'position'`; `SORTS` gains `{ value: 'position', label: 'Your order' }` at the end.
  - `sortNotes(notes, 'position')`: smallest position first, ties newest edit first.
  - `placeNote(notes: Note[], shown: string[], id: string, to: number): Map<string, number>`: the new positions after moving `id` to index `to` of `shown` (the ids as listed). One entry normally; every note whose position changes after a renumber.
- `src/lib/notes.ts`: `setPositions(db: Db, positions: Map<string, number>, now = Date.now()): Promise<void>`, one statement, moving `updated_at` but not `edited_at`.
- `src/lib/ui/row-drag.ts` (new): `dropIndex(from: number, dy: number, rowHeight: number, count: number): number`, and `dragRows(onmove: (id: string, to: number) => void)`, an attachment for the list's `ul` that handles a drag started on a row's `[data-grip]`.
- `src/lib/ui/NoteList.svelte` (new): the `ul` and its `NoteRow`s, moved out of the Dashboard page. It owns the row keys, the live region and the drag attachment.
  - Props: `rows: Note[]`, `selectedId: string | null`, `inTrash: boolean`, `compact: boolean`, `now: number`, `reorderable: boolean`, and `onselect`, `onshow`, `onvisible`, `onlayer`, `ontrash`, `onrestore`, `ondelete` (each `(note: Note) => void`), `onmove: (id: string, to: number) => void`.
- `src/lib/ui/NoteRow.svelte`: a new prop `grip: boolean` (default `false`) that renders the grip.
- `src/routes/+page.svelte`: renders `NoteList`; `move(id, to)` applies `placeNote`, saves with `setPositions`, and keeps focus on the row.
- `DESIGN.md`, `audit/DECISIONS.md`, `docs/backlog.md`, and the roadmap's row 3.

## Global constraints

- Bun, Svelte 5 runes, Tailwind v4, Vitest. No new dependencies.
- DESIGN.md's tokens and motion: 120ms ease-out for hover, 160ms for movement; under `prefers-reduced-motion: reduce`, colour changes stay and movement goes.
- Icons are Mage (`~icons/mage/...`), 1.5px stroke.
- The scrollbar rule: a scroller's overflow class sits beside `scrollbar-app` or `scrollbar-note`; `src/lib/scrollbars.test.ts` checks it.
- Contrast themes (forced colours) keep every state readable.
- svelte-autofixer on every changed component. Prettier after edits.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. The chunk merges into `1.2` locally with `--no-ff` once CI passes.

## Tasks

### Task 1: Your order, and where a moved note goes

**Files:** modify `src/lib/dashboard.ts`, `src/lib/notes.ts`; test in `src/lib/dashboard.test.ts`, `src/lib/notes.test.ts`.

**Produces:** `Sort` with `'position'`, `placeNote(notes, shown, id, to): Map<string, number>`, `setPositions(db, positions, now?)`.

- [x] **Failing tests, `dashboard.test.ts`** (the file's `note(changes)` helper builds a note):
  - `SORTS.at(-1)` is `{ value: 'position', label: 'Your order' }`, and `isSort('position')` is true.
  - `sortNotes` with `'position'`: positions 2, 0, 1 come out 0, 1, 2; two notes at the same position come newest edit first.
  - `placeNote`, with `a, b, c, d` at positions 0, 10, 20, 30 and `shown = ['a','b','c','d']`:
    - Moving `d` to 1 gives `Map { d → 5 }` (between `a` and `b`).
    - Moving `a` to 3 gives `{ a → 31 }` (after the last); moving `d` to 0 gives `{ d → -1 }`.
    - Moving `b` to 1 (where it is) gives an empty map.
    - With a filter: `shown = ['a','c','d']` (b hidden by the filter). Moving `d` to 1 puts it right after `a`: `{ d → 5 }`, between `a` and `b`, so `b` keeps its place.
    - When the gap has run out: `a, b, c, d` at `2 ** 53`, `2 ** 53 + 2`, `+ 4`, `+ 6`, where the midpoint of `a` and `b` can't be stored and rounds onto `a`. Moving `c` to 1 renumbers every note in the new order: `{ a → 0, c → 1, b → 2, d → 3 }`.
- [x] **Failing tests, `notes.test.ts`**:
  - `setPositions(db, new Map([['a', 5], ['b', -1]]), 9000)` saves both positions. Their `updatedAt` is 9000 and `editedAt` is unchanged. Another note is untouched.
  - An empty map does nothing (no statement runs).
- [x] **Run them:** `bunx vitest run src/lib/dashboard.test.ts src/lib/notes.test.ts`. Expected: they fail (`placeNote` and `setPositions` aren't exported; `'position'` isn't a sort).
- [x] **The code, `dashboard.ts`:**

```ts
export type Sort = 'edited' | 'created' | 'title' | 'position';
// SORTS gains, last: { value: 'position', label: 'Your order' }

// In sortNotes, before the A–Z branch:
if (sort === 'position') return notes.toSorted((a, b) => a.position - b.position || newest(a, b));

/**
 * The new positions after moving `id` to index `to` of `shown` (the ids as the
 * list shows them, filtered or not). The note goes right after the row it now
 * follows, or right before the first row: notes the filter hides keep their
 * places. Usually one entry. When the gap between two neighbours has run out,
 * every note is renumbered 0, 1, 2… and the map holds each one that changed.
 */
export function placeNote(
	notes: Note[],
	shown: string[],
	id: string,
	to: number
): Map<string, number> {
	const moved = notes.find((note) => note.id === id);
	if (!moved || shown.indexOf(id) === to) return new Map();
	const order = sortNotes(notes, 'position').filter((note) => note.id !== id);
	const others = shown.filter((each) => each !== id);
	const at = (each: string | undefined) => order.findIndex((note) => note.id === each);
	// Where it goes in the full order: after the row it now follows, or before the first.
	const index = to === 0 ? Math.max(0, at(others[0])) : at(others[to - 1]) + 1;
	const before = order[index - 1];
	const after = order[index];
	const position =
		before && after
			? (before.position + after.position) / 2
			: before
				? before.position + 1
				: after
					? after.position - 1
					: 0;
	if ((!before || position > before.position) && (!after || position < after.position)) {
		return new Map([[id, position]]);
	}
	const renumbered = order.toSpliced(index, 0, moved);
	return new Map(
		renumbered.flatMap((note, i) => (note.position === i ? [] : [[note.id, i] as const]))
	);
}
```

- [x] **The code, `notes.ts`** (beside `restoreNotes`, with the same comment about the pool):

```ts
/** Your order (2B chunk 3): every given note's new position, in one statement. */
export async function setPositions(
	db: Db,
	positions: Map<string, number>,
	now = Date.now()
): Promise<void> {
	if (positions.size === 0) return;
	const moves = JSON.stringify([...positions].map(([id, position]) => ({ id, position })));
	await db.execute(
		`UPDATE notes SET updated_at = $2,
		   position = (SELECT json_extract(value, '$.position') FROM json_each($1)
		               WHERE json_extract(value, '$.id') = notes.id)
		 WHERE id IN (SELECT json_extract(value, '$.id') FROM json_each($1))`,
		[moves, now]
	);
}
```

- [x] **Run them again.** Expected: pass. Then `bun run check`.
- [x] **Commit:** "Your order: a sort by position, and where a moved note goes".

### Task 2: The list as its own component, with row keys

**Files:** create `src/lib/ui/NoteList.svelte`, `src/lib/ui/NoteList.svelte.test.ts`; modify `src/routes/+page.svelte`.

**Consumes:** `NoteRow` as it is. **Produces:** `NoteList` with the props in Architecture (`reorderable` and `onmove` are accepted but unused until task 3).

- [x] **Failing tests, new `NoteList.svelte.test.ts`** (Chromium). A `setUp(rows, props)` renders `NoteList` with three notes `a`, `b`, `c` (named "Apples", "Bread", "Cheese"), `vi.fn()` callbacks, `now: 0`, `compact: false`, `inTrash: false`, `reorderable: false`, `selectedId: null`. A `row(name)` helper returns `page.getByRole('button', { name: … })` for the row's main button (its name starts with the note's name).
  - It's a list with one item per note.
  - Focus on Bread, `{ArrowDown}`: Cheese has focus. `{ArrowUp}` twice: Apples. `{ArrowUp}` on Apples stays on Apples.
  - `{End}` from Apples: Cheese. `{Home}`: Apples.
  - Arrow keys on a row's Hide button do nothing (focus stays there).
  - Clicking a row calls `onselect` with that note; double-clicking calls `onshow`.
- [x] **Run:** `bunx vitest run src/lib/ui/NoteList.svelte.test.ts`. Expected: fails (no component).
- [x] **The component.** Move the `ul` and its `{#each}` from the Dashboard page into `NoteList.svelte` unchanged, with the callbacks taking the note (`onselect={() => onselect(note)}` and so on). The keys, on the `ul`:

```ts
// The rows' main buttons, in order: what Up, Down, Home and End move between.
function rowButtons(list: HTMLElement): HTMLElement[] {
	return [...list.querySelectorAll<HTMLElement>(':scope > li > button')];
}

function onkeydown(event: KeyboardEvent) {
	const list = event.currentTarget as HTMLElement;
	const buttons = rowButtons(list);
	const at = buttons.indexOf(event.target as HTMLElement);
	if (at === -1 || event.ctrlKey || event.shiftKey || event.metaKey) return;
	const next = event.altKey
		? undefined
		: { ArrowUp: at - 1, ArrowDown: at + 1, Home: 0, End: buttons.length - 1 }[event.key];
	if (next === undefined) return;
	event.preventDefault();
	buttons[Math.max(0, Math.min(buttons.length - 1, next))].focus();
}
```

- [x] **The page:** replace the `ul` with `<NoteList rows={rows} … onselect={select} onshow={(note) => void bringToFront(note)} … />`, `reorderable={view === 'notes' && sort === 'position'}`, `onmove={() => {}}` for now. `focusRow` keeps working: the rows still render `li[data-note-id] > button`.
- [x] **Run** the new tests and `bun run check`, then svelte-autofixer on `NoteList.svelte`. In the browser pane or the dev build, the Dashboard's list looks and behaves as before.
- [x] **Commit:** "The Notes list is its own component, and Up, Down, Home and End move between rows (L-01)".

### Task 3: Moving a row with Alt+Up and Alt+Down

**Files:** modify `src/lib/ui/NoteList.svelte`, `src/lib/ui/NoteList.svelte.test.ts`, `src/routes/+page.svelte`.

**Consumes:** `placeNote`, `setPositions` (task 1), `NoteList` (task 2).

- [x] **Failing tests, `NoteList.svelte.test.ts`:**
  - With `reorderable: true`, focus on Bread, `{Alt>}{ArrowDown}{/Alt}`: `onmove` is called once with `('b', 2)`. `{Alt>}{ArrowUp}{/Alt}` calls `('b', 0)`.
  - Alt+Up on the first row and Alt+Down on the last don't call `onmove`.
  - After rerendering with the new order (`rerender({ rows: [a, c, b] })`), the live region (`role="status"`) reads "Moved to 3 of 3", and Bread's button has focus.
  - With `reorderable: false`, Alt+Down doesn't call `onmove`, and the live region reads "Sort by Your order to move notes."
- [x] **Run.** Expected: fail.
- [x] **The code, `NoteList.svelte`:** in `onkeydown`, before the plain keys:

```ts
if (event.altKey && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
	event.preventDefault();
	if (!reorderable) {
		said = 'Sort by Your order to move notes.';
		return;
	}
	const to = at + (event.key === 'ArrowUp' ? -1 : 1);
	if (to < 0 || to >= buttons.length) return;
	moving = rows[at].id;
	onmove(rows[at].id, to);
	return;
}
```

A `$state` `moving: string | null` and `said: string`. An effect on `rows`: when `moving` is set and its row has moved, focus its button and set `said` to `Moved to ${index + 1} of ${rows.length}`, then clear `moving`. The live region: `<p role="status" class="sr-only">{said}</p>` after the `ul`.

- [x] **The page:**

```ts
// Your order (L-02): the new place, on screen first, then saved.
async function move(id: string, to: number) {
	const positions = placeNote(
		notes,
		rows.map((row) => row.id),
		id,
		to
	);
	if (positions.size === 0) return;
	notes = notes.map((note) =>
		positions.has(note.id) ? { ...note, position: positions.get(note.id)! } : note
	);
	await setPositions(db, positions);
}
```

Pass `onmove={(id, to) => void move(id, to)}`.

- [x] **Run** the tests, `bun run check`, svelte-autofixer. In the dev build: sort by Your order, Alt+Down a few rows, reopen the Dashboard, and the order holds.
- [x] **Commit:** "Alt+Up and Alt+Down move a note in Your order, and say where it went (L-02)".

### Task 4: Dragging by the grip

**Files:** create `src/lib/ui/row-drag.ts`, `src/lib/ui/row-drag.test.ts`; modify `src/lib/ui/NoteRow.svelte`, `src/lib/ui/NoteRow.svelte.test.ts`, `src/lib/ui/NoteList.svelte`, `src/lib/ui/NoteList.svelte.test.ts`.

**Consumes:** `NoteList`'s `onmove` (tasks 2 and 3).

- [x] **Failing tests, `row-drag.test.ts`** (unit): `dropIndex(from, dy, rowHeight, count)`:
  - `dropIndex(1, 0, 52, 4)` is 1; `dropIndex(1, 25, 52, 4)` is 1; `dropIndex(1, 27, 52, 4)` is 2 (past half a row).
  - `dropIndex(1, -60, 52, 4)` is 0; `dropIndex(1, -500, 52, 4)` is 0; `dropIndex(1, 500, 52, 4)` is 3.
- [x] **Failing tests, `NoteRow.svelte.test.ts`:** with `grip: true` the row has a `[data-grip]` element, `aria-hidden`, titled "Drag to reorder"; without it, none.
- [x] **Failing tests, `NoteList.svelte.test.ts`** (pointer events dispatched on the grip, like the note header's `mouse` helper: `new PointerEvent(type, { bubbles: true, button: 0, buttons, clientX, clientY, pointerId: 1 })`):
  - With `reorderable: true`, every row has a grip; with `false`, none do. The Trash (`inTrash: true`) has none.
  - Press Apples' grip, move 2px, release: no `onmove`, no row moved (under the 4px slop).
  - Press Apples' grip, move down 1.5 rows (78px) in a few steps, release: `onmove('a', 1)`. While held, Apples' `li` has `data-dragging` and a `translateY` transform; after release, no row has either.
  - Press, move 78px, press Escape, release: no `onmove`, and the transforms are gone.
- [x] **Run.** Expected: fail.
- [x] **The grip, `NoteRow.svelte`** (inside the `li`, before the main button, so the press never reaches the button's click):

```svelte
{#if grip}
	<!-- Mouse only, like the resize grip: Alt+Up and Alt+Down move a row from the keyboard. -->
	<span
		data-grip
		aria-hidden="true"
		title="Drag to reorder"
		class="absolute inset-y-0 start-1 z-1 flex w-3 cursor-grab items-center text-ink-subtle opacity-0 transition-opacity duration-120 ease-out group-hover:opacity-100 group-data-dragging:cursor-grabbing group-data-dragging:opacity-100">
		<!-- Mage's dots, in two columns: Mage has no six-dot grip. -->
		<svg
			viewBox="0 0 24 24"
			class="size-3"
			fill="none"
			stroke="currentColor"
			stroke-width="1.5"
			stroke-linecap="round"
			stroke-linejoin="round">
			<path
				d="M9 5.92A.96.96 0 1 0 9 4a.96.96 0 0 0 0 1.92m0 7.04a.96.96 0 1 0 0-1.92a.96.96 0 0 0 0 1.92M9 20a.96.96 0 1 0 0-1.92a.96.96 0 0 0 0 1.92" />
			<path
				d="M15 5.92A.96.96 0 1 0 15 4a.96.96 0 0 0 0 1.92m0 7.04a.96.96 0 1 0 0-1.92a.96.96 0 0 0 0 1.92M15 20a.96.96 0 1 0 0-1.92a.96.96 0 0 0 0 1.92" />
		</svg>
	</span>
{/if}
```

The `li` gains `group`, and while dragged (`data-dragging`) `bg-surface shadow-floating` and `z-2`.

- [x] **The drag, `row-drag.ts`:**

```ts
// Drag to reorder (L-02): a press on a row's grip lifts the row once it moves
// 4px; the rows it passes slide aside; letting go drops it in the gap.

const DRAG_SLOP = 4; // Windows' SM_CXDRAG, as in note-header.ts.
const EDGE = 32; // Near the list's top or bottom, it scrolls.
const SCROLL_STEP = 8; // px per frame at the very edge.

/** The index a row dragged `dy` px from index `from` would drop at. */
export function dropIndex(from: number, dy: number, rowHeight: number, count: number): number {
	return Math.max(0, Math.min(count - 1, from + Math.round(dy / rowHeight)));
}

/** An attachment for the list's `ul`. */
export function dragRows(onmove: (id: string, to: number) => void) {
	return (list: HTMLElement) => {
		let drag: {
			row: HTMLElement;
			rows: HTMLElement[];
			from: number;
			to: number;
			startY: number;
			startScroll: number;
			y: number;
			lifted: boolean;
			frame: number;
		} | null = null;

		const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

		function layout() {
			if (!drag) return;
			const height = drag.row.offsetHeight;
			const dy = drag.y - drag.startY + (list.scrollTop - drag.startScroll);
			drag.to = dropIndex(drag.from, dy, height, drag.rows.length);
			drag.row.style.transform = `translateY(${dy}px)`;
			drag.rows.forEach((row, i) => {
				if (row === drag!.row) return;
				const shift =
					drag!.from < drag!.to && i > drag!.from && i <= drag!.to
						? -height
						: drag!.from > drag!.to && i >= drag!.to && i < drag!.from
							? height
							: 0;
				row.style.transition = still() ? '' : 'transform 160ms ease-out';
				row.style.transform = shift ? `translateY(${shift}px)` : '';
			});
		}

		function scroll() {
			if (!drag) return;
			const box = list.getBoundingClientRect();
			const near = drag.y < box.top + EDGE ? -1 : drag.y > box.bottom - EDGE ? 1 : 0;
			if (near) {
				list.scrollTop += near * SCROLL_STEP;
				layout();
			}
			drag.frame = requestAnimationFrame(scroll);
		}

		function end(drop: boolean) {
			if (!drag) return;
			const { row, rows, from, to, lifted, frame } = drag;
			cancelAnimationFrame(frame);
			drag = null;
			for (const each of rows) {
				each.style.transition = '';
				each.style.transform = '';
			}
			delete row.dataset.dragging;
			if (drop && lifted && to !== from) onmove(row.dataset.noteId!, to);
		}

		function down(event: PointerEvent) {
			const grip = (event.target as Element).closest('[data-grip]');
			if (!grip || event.button !== 0) return;
			event.preventDefault();
			const row = grip.closest('li') as HTMLElement;
			const rows = [...list.querySelectorAll<HTMLElement>(':scope > li')];
			drag = {
				row,
				rows,
				from: rows.indexOf(row),
				to: rows.indexOf(row),
				startY: event.clientY,
				startScroll: list.scrollTop,
				y: event.clientY,
				lifted: false,
				frame: 0
			};
		}

		function move(event: PointerEvent) {
			if (!drag) return;
			drag.y = event.clientY;
			if (!drag.lifted) {
				if (Math.abs(drag.y - drag.startY) < DRAG_SLOP) return;
				drag.lifted = true;
				drag.row.dataset.dragging = '';
				drag.frame = requestAnimationFrame(scroll);
			}
			layout();
		}

		function key(event: KeyboardEvent) {
			if (drag && event.key === 'Escape') {
				event.preventDefault();
				event.stopPropagation();
				end(false);
			}
		}

		const up = () => end(true);
		const cancel = () => end(false);
		list.addEventListener('pointerdown', down);
		// On the window, not captured: a drag that leaves the list still follows.
		window.addEventListener('pointermove', move);
		window.addEventListener('pointerup', up);
		window.addEventListener('pointercancel', cancel);
		// Capture, so the Dashboard's Escape (close the pane) doesn't also run.
		window.addEventListener('keydown', key, true);
		return () => {
			end(false);
			list.removeEventListener('pointerdown', down);
			window.removeEventListener('pointermove', move);
			window.removeEventListener('pointerup', up);
			window.removeEventListener('pointercancel', cancel);
			window.removeEventListener('keydown', key, true);
		};
	};
}
```

In `NoteList.svelte`: `{@attach dragRows((id, to) => onmove(id, to))}` on the `ul`, and `grip={reorderable && !inTrash}` on each row. The transforms are cleared before `onmove`, with no transition, so the rows don't animate back when Svelte reorders them.

- [x] **Run** the tests, `bun run check`, svelte-autofixer on `NoteRow` and `NoteList`.
- [x] **In the dev build, with you:** in Your order, hover a row and see the grip; drag a note down and up; drag past the list's bottom edge and it scrolls; Escape mid-drag puts it back; a click on a row still selects it and a double-click still opens it; the other sorts show no grip; light, dark and a Contrast theme.
- [x] **Commit:** "Drag a note by its grip to reorder Your order (L-02)".

### Task 5: DESIGN.md, decisions and backlog

**Files:** `DESIGN.md`, `audit/DECISIONS.md`, `docs/backlog.md`, `docs/superpowers/plans/2026-12-01-phase-2-roadmap.md`.

- [x] **DESIGN.md**, in the Dashboard section:
  - `note-row`: in Your order, a six-dot grip in the start padding on hover (12px, `{colors.ink-subtle}`, `grab` cursor, "Drag to reorder"). While dragged: `{colors.surface}`, the floating shadow, above the other rows, which slide aside in 160ms.
  - A new **Keys in the list** bullet: Up, Down, Home and End move between rows; Alt+Up and Alt+Down move a note in Your order and say "Moved to 3 of 12"; in another sort they say how to.
  - The sort menu's options: Last edited, Created, A–Z, Your order.
  - Motion: "Rows making room for a dragged row: 160ms ease-out."
- [x] **audit/DECISIONS.md**, a row for L-01 and L-02: no virtualising in 1.2; drag only in Your order; a grip on hover; Alt+Up and Alt+Down (owner, 2026-12-02).
- [x] **docs/backlog.md**, L-01: arrow keys done in 1.2; virtualising left out until a list is slow. L-02: done in 1.2.
- [x] **The roadmap's** 2B row 3: "The list takes arrow keys (virtualising left out, 2026-12-02)."
- [x] Prettier on all four. **Commit:** "DESIGN.md and decisions: Your order, the grip and the list's keys".

### Task 6: Checks and merge

- [x] `bun run check`, lint, `bun run test`, `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test`, and svelte-autofixer on `NoteRow`, `NoteList` and the Dashboard page.
- [x] **With you, in the dev build:** Narrator reads a row as "Bread, 2 of 3" in the list, and "Moved to 3 of 12" after Alt+Down. Restore a backup made before this chunk: notes keep their order.
- [x] Results written below; tick the tasks. Push, CI green, merge into `1.2` with `--no-ff`, push `1.2`.

## Results (2026-12-02)

- Commits on `2b-chunk-3-list`: Your order and positions (cad5574), the list component and row keys (a841dd2), Alt+Up and Alt+Down (4b6561e), the grip and drag (66b9fc7), the docs (3b3b770).
- **Went as planned, with three changes found while building:**
  - The row keys matched `li > button`, which also caught each row's icon buttons. They match the main button only (`button[aria-pressed]`).
  - Task 2 left `reorderable` and `onmove` out of `NoteList` until task 3, so no commit has unused props (lint).
  - Focus after Alt+Up or Alt+Down: the plan's `$effect` was replaced by a `tick()` after `onmove`, since the Dashboard reorders its notes before it saves. svelte-autofixer had flagged state written in the effect.
  - The list's drag tests load `layout.css`, so rows are 52px there as in the app.
- Checks: `bun run check` and lint clean; 360 tests in 33 files; `cargo fmt`, clippy with `-D warnings` and 35 Rust tests pass; svelte-autofixer clean on `NoteRow` and `NoteList`.
- **With the owner in the dev build:** Your order, the grip, dragging, Escape, scrolling at the edge, the row keys and Alt+Up/Down all work, and the order holds after reopening.
