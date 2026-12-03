import type { Note, NoteColor } from './notes';
import { parseRows } from './rows';

export type Show = 'all' | 'visible' | 'hidden';
export type View = 'notes' | 'trash' | 'settings';
/** The Notes list's order: last edited, created, A–Z by name (title, else first
 *  line), or Your order (L-02), the order you dragged them into. */
export type Sort = 'edited' | 'created' | 'title' | 'position';

export const SORTS: readonly { value: Sort; label: string }[] = [
	{ value: 'edited', label: 'Last edited' },
	{ value: 'created', label: 'Created' },
	{ value: 'title', label: 'A–Z' },
	{ value: 'position', label: 'Your order' }
];

export function isSort(value: unknown): value is Sort {
	return SORTS.some((sort) => sort.value === value);
}

// DESIGN.md: the pane needs room, so the sidebar folds to a rail below this.
const PANE_ROOM = 1040;

function lines(note: Note): string[] {
	return parseRows(note.content, note.kind).map((row) => row.text.trim());
}

/** The first line with any words on it: an untitled note's name. */
export function firstLine(note: Note): string {
	return lines(note).find((line) => line !== '') ?? '';
}

/** The note's name everywhere it's listed: its title, or its first line. */
export function noteName(note: Note): string {
	return note.title.trim() || firstLine(note);
}

/** What Narrator and window lists call a note's window (D-44). */
export function windowTitle(note: Note): string {
	return `${noteName(note) || 'Empty note'} - Stucky Notes`;
}

/** Search looks through the title and every line, checklist tasks included, ignoring case. */
export function matchesSearch(note: Note, query: string): boolean {
	const wanted = query.trim().toLowerCase();
	if (wanted === '') return true;
	return [note.title, ...lines(note)].some((line) => line.toLowerCase().includes(wanted));
}

/** Null `color` keeps every colour. */
export function filterNotes(
	notes: Note[],
	show: Show,
	query: string,
	color: NoteColor | null = null
): Note[] {
	return notes.filter(
		(note) =>
			(show === 'all' || note.visible === (show === 'visible')) &&
			(color === null || note.color === color) &&
			matchesSearch(note, query)
	);
}

const byTitle = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });

/** Newest first for the times. A–Z ignores capitals, and puts empty notes last.
 *  Your order: smallest position first, ties newest edit first. */
export function sortNotes(notes: Note[], sort: Sort): Note[] {
	const newest = (a: Note, b: Note) => b.editedAt - a.editedAt;
	if (sort === 'edited') return notes.toSorted(newest);
	if (sort === 'created') return notes.toSorted((a, b) => b.createdAt - a.createdAt);
	if (sort === 'position') return notes.toSorted((a, b) => a.position - b.position || newest(a, b));
	const titles = new Map(notes.map((note) => [note.id, noteName(note)]));
	return notes.toSorted((a, b) => {
		const [x, y] = [titles.get(a.id) ?? '', titles.get(b.id) ?? ''];
		if ((x === '') !== (y === '')) return x === '' ? 1 : -1;
		return byTitle.compare(x, y) || newest(a, b);
	});
}

/**
 * The new positions after moving `id` to index `to` of `shown` (the ids as the
 * list shows them, filtered or not). The note goes right after the row it now
 * follows, or right before the first row, so notes a filter hides keep their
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

function sameDay(a: Date, b: Date): boolean {
	return a.toDateString() === b.toDateString();
}

const MINUTE = 60_000;

/**
 * The list's time column (D-27). The words are English, like the rest of the
 * app; times and dates follow the system locale (undefined), or `locale`.
 * "Just now", "5 min ago", then today's time ("09:05" or "9:05 AM"),
 * "Yesterday", "4 Mar", and "31 Dec 2025" for other years.
 */
export function formatTime(ms: number, now: number, locale?: string): string {
	// A time ahead of now (another PC's clock, in a restored note) is just now.
	const ago = Math.max(0, now - ms);
	if (ago < MINUTE) return 'Just now';
	if (ago < 60 * MINUTE) return `${Math.floor(ago / MINUTE)} min ago`;

	const date = new Date(ms);
	const today = new Date(now);
	const yesterday = new Date(now);
	yesterday.setDate(today.getDate() - 1);
	if (sameDay(date, today)) return date.toLocaleTimeString(locale, { timeStyle: 'short' });
	if (sameDay(date, yesterday)) return 'Yesterday';
	const options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' };
	if (date.getFullYear() !== today.getFullYear()) options.year = 'numeric';
	return date.toLocaleDateString(locale, options);
}

/** The time in full, for a tooltip: "Edited 29 Nov 2026, 07:29". */
export function describeTime(verb: 'Edited' | 'Deleted', ms: number, locale?: string): string {
	const when = new Date(ms).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' });
	return `${verb} ${when}`;
}

/**
 * Where focus goes when a row leaves the list (D-39): the next row, or the
 * previous one if it was last. Null when nothing is left, or it wasn't listed.
 */
export function focusAfterRemoval(ids: string[], removed: string): string | null {
	const at = ids.indexOf(removed);
	if (at === -1) return null;
	return ids[at + 1] ?? ids[at - 1] ?? null;
}

/** Collapsed if you collapsed it, or while the pane needs the room. */
export function sidebarCollapsed(byYou: boolean, paneOpen: boolean, width: number): boolean {
	return byYou || (paneOpen && width < PANE_ROOM);
}

/** DESIGN.md: rows drop the time and shrink the layer chip when the list is narrow. */
export function compactRows(width: number, paneOpen: boolean): boolean {
	return paneOpen ? width < 1180 : width < 860;
}
