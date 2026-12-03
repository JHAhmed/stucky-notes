import { describe, expect, it } from 'vitest';
import {
	compactRows,
	filterNotes,
	firstLine,
	describeTime,
	focusAfterRemoval,
	formatTime,
	isSort,
	matchesSearch,
	noteName,
	placeNote,
	SORTS,
	sidebarCollapsed,
	sortNotes,
	windowTitle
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
		hideCompleted: false,
		title: '',
		wakeAt: null,
		position: 0,
		createdAt: 0,
		updatedAt: 0,
		editedAt: 0,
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

describe('noteName', () => {
	it('is the title, trimmed, when the note has one', () => {
		expect(noteName(note({ title: '  Groceries ', content: 'Milk' }))).toBe('Groceries');
	});

	it('is the first line when the note has no title', () => {
		expect(noteName(note({ title: ' ', content: 'Milk\nEggs' }))).toBe('Milk');
		expect(noteName(note({ content: '' }))).toBe('');
	});
});

describe('windowTitle', () => {
	it('names the window after the note, then the app', () => {
		expect(windowTitle(note({ title: 'Groceries', content: 'Milk' }))).toBe(
			'Groceries - Stucky Notes'
		);
		expect(windowTitle(note({ content: 'Milk' }))).toBe('Milk - Stucky Notes');
		expect(windowTitle(note({ content: '' }))).toBe('Empty note - Stucky Notes');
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

	it('matches the title too', () => {
		expect(matchesSearch(note({ title: 'Groceries', content: 'Milk' }), 'groc')).toBe(true);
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

	it('keeps one colour, or all of them', () => {
		const sky = note({ id: 'sky', color: 'sky' });
		expect(filterNotes([shown, sky], 'all', '', 'sky')).toEqual([sky]);
		expect(filterNotes([shown, sky], 'all', '', null)).toEqual([shown, sky]);
	});
});

describe('sortNotes', () => {
	const ids = (notes: Note[]) => notes.map((n) => n.id);
	const a = note({ id: 'a', content: 'banana', createdAt: 3, editedAt: 1 });
	const b = note({ id: 'b', content: 'Apple 10', createdAt: 1, editedAt: 3 });
	const c = note({ id: 'c', content: 'apple 9', createdAt: 2, editedAt: 2 });
	const empty = note({ id: 'empty', content: '', createdAt: 0, editedAt: 0 });

	it('puts the last edited first', () => {
		expect(ids(sortNotes([a, b, c], 'edited'))).toEqual(['b', 'c', 'a']);
	});

	it('puts the newest first by creation', () => {
		expect(ids(sortNotes([a, b, c], 'created'))).toEqual(['a', 'c', 'b']);
	});

	it('sorts A–Z ignoring capitals, numbers as numbers, empty notes last', () => {
		expect(ids(sortNotes([empty, a, b, c], 'title'))).toEqual(['c', 'b', 'a', 'empty']);
	});

	it('sorts a titled note A–Z by its title, not its first line', () => {
		const titled = note({ id: 'titled', title: 'Aardvark', content: 'zebra' });
		expect(ids(sortNotes([a, titled], 'title'))).toEqual(['titled', 'a']);
	});

	it('leaves the list it was given alone', () => {
		const list = [a, b];
		sortNotes(list, 'title');
		expect(ids(list)).toEqual(['a', 'b']);
	});

	// L-02: Your order.
	it('offers Your order last', () => {
		expect(SORTS.at(-1)).toEqual({ value: 'position', label: 'Your order' });
		expect(isSort('position')).toBe(true);
	});

	it('puts the smallest position first in Your order, ties newest edit first', () => {
		const x = note({ id: 'x', position: 2 });
		const y = note({ id: 'y', position: 0, editedAt: 1 });
		const z = note({ id: 'z', position: 1 });
		const tie = note({ id: 'tie', position: 0, editedAt: 5 });
		expect(ids(sortNotes([x, y, z, tie], 'position'))).toEqual(['tie', 'y', 'z', 'x']);
	});
});

describe('placeNote', () => {
	const four = (positions: number[]) =>
		['a', 'b', 'c', 'd'].map((id, i) => note({ id, position: positions[i] }));
	const notes = four([0, 10, 20, 30]);
	const shown = ['a', 'b', 'c', 'd'];

	it('puts a note between its new neighbours', () => {
		expect(placeNote(notes, shown, 'd', 1)).toEqual(new Map([['d', 5]]));
	});

	it('puts a note after the last, or before the first', () => {
		expect(placeNote(notes, shown, 'a', 3)).toEqual(new Map([['a', 31]]));
		expect(placeNote(notes, shown, 'd', 0)).toEqual(new Map([['d', -1]]));
	});

	it('changes nothing when the note stays where it is', () => {
		expect(placeNote(notes, shown, 'b', 1)).toEqual(new Map());
	});

	it('leaves notes a filter hides where they are', () => {
		// b is filtered out: d goes right after a, so still before b.
		expect(placeNote(notes, ['a', 'c', 'd'], 'd', 1)).toEqual(new Map([['d', 5]]));
	});

	it('renumbers every note when the gap has run out', () => {
		// Up here the midpoint of a and b can't be stored: it rounds onto a.
		const crowded = four([2 ** 53, 2 ** 53 + 2, 2 ** 53 + 4, 2 ** 53 + 6]);
		expect(placeNote(crowded, shown, 'c', 1)).toEqual(
			new Map([
				['a', 0],
				['c', 1],
				['b', 2],
				['d', 3]
			])
		);
	});
});

describe('formatTime', () => {
	const now = new Date(2026, 10, 28, 15, 30).getTime();
	const at = (...parts: [number, number, number, number?, number?, number?]) =>
		new Date(...parts).getTime();
	// ICU puts a narrow no-break space before AM and PM.
	const plain = (text: string) => text.replace(/\s/g, ' ');

	it('says Just now for the last minute', () => {
		expect(formatTime(now, now)).toBe('Just now');
		expect(formatTime(now - 59_000, now)).toBe('Just now');
	});

	it('counts minutes for the last hour', () => {
		expect(formatTime(now - 60_000, now)).toBe('1 min ago');
		expect(formatTime(now - 59 * 60_000 - 59_000, now)).toBe('59 min ago');
	});

	it('shows the time for earlier today, in the locale’s own clock', () => {
		expect(formatTime(at(2026, 10, 28, 9, 5), now, 'en-GB')).toBe('09:05');
		expect(plain(formatTime(at(2026, 10, 28, 9, 5), now, 'en-US'))).toBe('9:05 AM');
	});

	it('says Yesterday for yesterday, even a few minutes ago', () => {
		expect(formatTime(at(2026, 10, 27, 23, 0), now)).toBe('Yesterday');
		const justAfterMidnight = at(2026, 10, 28, 0, 5);
		expect(formatTime(at(2026, 10, 27, 23, 50), justAfterMidnight)).toBe('15 min ago');
	});

	it('shows day and month this year, and the year before that', () => {
		expect(formatTime(at(2026, 2, 4), now, 'en-GB')).toBe('4 Mar');
		expect(formatTime(at(2025, 11, 31), now, 'en-GB')).toBe('31 Dec 2025');
		expect(formatTime(at(2026, 2, 4), now, 'en-US')).toBe('Mar 4');
	});

	it('treats a time from the future (another PC’s clock) as just now', () => {
		expect(formatTime(now + 5 * 60_000, now)).toBe('Just now');
	});
});

describe('describeTime', () => {
	it('says what happened and when, in full', () => {
		const ms = new Date(2026, 10, 29, 7, 29).getTime();
		expect(describeTime('Edited', ms, 'en-GB')).toBe('Edited 29 Nov 2026, 07:29');
		expect(describeTime('Deleted', ms, 'en-GB')).toBe('Deleted 29 Nov 2026, 07:29');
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

describe('focusAfterRemoval', () => {
	it('moves to the next row', () => {
		expect(focusAfterRemoval(['a', 'b', 'c'], 'b')).toBe('c');
		expect(focusAfterRemoval(['a', 'b', 'c'], 'a')).toBe('b');
	});

	it('moves back when the last row goes', () => {
		expect(focusAfterRemoval(['a', 'b', 'c'], 'c')).toBe('b');
	});

	it('has nowhere to go when the only row goes, or the row isn’t listed', () => {
		expect(focusAfterRemoval(['a'], 'a')).toBeNull();
		expect(focusAfterRemoval(['a', 'b'], 'z')).toBeNull();
	});
});
