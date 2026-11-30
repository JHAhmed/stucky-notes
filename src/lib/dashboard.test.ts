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
		hideCompleted: false,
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
