import type { Note } from './notes';
import { parseRows } from './rows';

export type Show = 'all' | 'visible' | 'hidden';
export type View = 'notes' | 'trash' | 'settings';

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
