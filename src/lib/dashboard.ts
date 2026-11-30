import type { Note, NoteColor } from './notes';
import { parseRows } from './rows';

export type Show = 'all' | 'visible' | 'hidden';
export type View = 'notes' | 'trash' | 'settings';
/** The Notes list's order: last edited, created, or A–Z by the first line. */
export type Sort = 'edited' | 'created' | 'title';

export const SORTS: readonly { value: Sort; label: string }[] = [
	{ value: 'edited', label: 'Last edited' },
	{ value: 'created', label: 'Created' },
	{ value: 'title', label: 'A–Z' }
];

export function isSort(value: unknown): value is Sort {
	return SORTS.some((sort) => sort.value === value);
}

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

/** Newest first for the times. A–Z ignores capitals, and puts empty notes last. */
export function sortNotes(notes: Note[], sort: Sort): Note[] {
	const newest = (a: Note, b: Note) => b.editedAt - a.editedAt;
	if (sort === 'edited') return notes.toSorted(newest);
	if (sort === 'created') return notes.toSorted((a, b) => b.createdAt - a.createdAt);
	const titles = new Map(notes.map((note) => [note.id, firstLine(note)]));
	return notes.toSorted((a, b) => {
		const [x, y] = [titles.get(a.id) ?? '', titles.get(b.id) ?? ''];
		if ((x === '') !== (y === '')) return x === '' ? 1 : -1;
		return byTitle.compare(x, y) || newest(a, b);
	});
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
