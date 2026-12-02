import { describe, expect, it } from 'vitest';
import {
	dayStamp,
	makeBackup,
	markdownFiles,
	mergeBackup,
	parseBackup,
	restorePreview,
	restoreSummary
} from './backup';
import type { Note } from './notes';

function note(changes: Partial<Note>): Note {
	return {
		id: crypto.randomUUID(),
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

const names = (notes: Note[]) => markdownFiles(notes).map((file) => file.name);

describe('markdownFiles', () => {
	it('names each file after the note’s first line', () => {
		expect(names([note({ content: 'Groceries\nmilk' })])).toEqual(['Groceries']);
	});

	it('names a titled note’s file after its title', () => {
		expect(names([note({ title: 'Shopping', content: 'Groceries' })])).toEqual(['Shopping']);
	});

	it('drops characters Windows forbids in names, and control characters', () => {
		expect(names([note({ content: 'a<b>c:d"e/f\\g|h?i*j\u0007k' })])).toEqual(['abcdefghijk']);
	});

	it('squeezes spaces and drops trailing dots', () => {
		expect(names([note({ content: '  Plan   for    May...  ' })])).toEqual(['Plan for May']);
	});

	it('cuts long names to 60 characters', () => {
		const [name] = names([note({ content: 'x'.repeat(100) })]);
		expect(name).toHaveLength(60);
	});

	it('trims again after the cut', () => {
		const [name] = names([note({ content: `${'x'.repeat(59)} y` })]);
		expect(name).toBe('x'.repeat(59));
	});

	it('calls an empty note "Untitled note"', () => {
		expect(names([note({ content: '' }), note({ content: '???' })])).toEqual([
			'Untitled note',
			'Untitled note (2)'
		]);
	});

	it('steers clear of Windows’ reserved names, in any case', () => {
		expect(names([note({ content: 'con' }), note({ content: 'LPT1' })])).toEqual([
			'con note',
			'LPT1 note'
		]);
	});

	it('numbers repeats, ignoring case', () => {
		expect(
			names([note({ content: 'Ideas' }), note({ content: 'ideas' }), note({ content: 'IDEAS' })])
		).toEqual(['Ideas', 'ideas (2)', 'IDEAS (3)']);
	});

	it('keeps a checklist’s Markdown, with one newline at the end', () => {
		const content = '- [x] Book flights\n- [ ] Pack\n\n';
		const [file] = markdownFiles([note({ kind: 'checklist', content })]);
		expect(file).toEqual({ name: 'Book flights', content: '- [x] Book flights\n- [ ] Pack\n' });
	});

	it('leaves out notes in the Trash', () => {
		expect(names([note({ content: 'Gone', deletedAt: 5 }), note({ content: 'Kept' })])).toEqual([
			'Kept'
		]);
	});
});

describe('makeBackup and parseBackup', () => {
	it('round-trips every note, the Trash included', () => {
		const notes = [
			note({
				content: 'A',
				x: 4,
				homeMonitor: '0,0,1920,1080',
				title: 'Groceries',
				wakeAt: 5000,
				position: -3.5
			}),
			note({ deletedAt: 9 })
		];
		const text = makeBackup(notes, 1234);
		expect(JSON.parse(text)).toMatchObject({ app: 'stucky-notes', format: 1, exportedAt: 1234 });
		expect(parseBackup(text)).toEqual({ notes, skipped: 0 });
	});

	it('reads a 1.0 backup, which has no editedAt, hideCompleted or 1.2’s fields', () => {
		const { editedAt, hideCompleted, title, wakeAt, position, ...old } = note({ updatedAt: 70 });
		expect([editedAt, hideCompleted, title, wakeAt, position]).toEqual([0, false, '', null, 0]);
		const text = JSON.stringify({ app: 'stucky-notes', format: 1, exportedAt: 0, notes: [old] });
		expect(parseBackup(text).notes[0]).toMatchObject({
			editedAt: 70,
			hideCompleted: false,
			title: '',
			wakeAt: null,
			position: -70
		});
	});

	it('reads a 1.1 backup, which has no title, wake time or position', () => {
		const { title, wakeAt, position, ...old } = note({ editedAt: 40, updatedAt: 70 });
		expect([title, wakeAt, position]).toEqual(['', null, 0]);
		const text = JSON.stringify({ app: 'stucky-notes', format: 1, exportedAt: 0, notes: [old] });
		expect(parseBackup(text).notes[0]).toMatchObject({ title: '', wakeAt: null, position: -40 });
	});

	it('refuses a file that isn’t a backup', () => {
		expect(() => parseBackup('not json')).toThrow("That file isn't a Stucky Notes backup.");
		expect(() => parseBackup('{"notes": []}')).toThrow("That file isn't a Stucky Notes backup.");
		expect(() => parseBackup('[1, 2]')).toThrow("That file isn't a Stucky Notes backup.");
	});

	it('refuses a backup from a newer version', () => {
		const text = JSON.stringify({ app: 'stucky-notes', format: 2, exportedAt: 0, notes: [] });
		expect(() => parseBackup(text)).toThrow(
			'This backup is from a newer Stucky Notes. Update the app, then try again.'
		);
	});

	it('skips broken notes and counts them', () => {
		const good = note({ content: 'Fine' });
		const text = JSON.stringify({
			app: 'stucky-notes',
			format: 1,
			exportedAt: 0,
			notes: [
				good,
				{ ...good, id: 7 },
				{ ...good, id: 'b', color: 'purple' },
				{ ...good, id: 'c', x: 'left' },
				{ ...good, id: 'd', updatedAt: null },
				{ ...good, id: 'e', editedAt: 'today' },
				{ ...good, id: 'f', hideCompleted: 1 },
				{ ...good, id: 'g', title: 5 },
				{ ...good, id: 'h', wakeAt: 'soon' },
				{ ...good, id: 'i', position: null },
				// Ids that can't name a window (C-12).
				{ ...good, id: '' },
				{ ...good, id: 'has space.v2' },
				'nonsense'
			]
		});
		expect(parseBackup(text)).toEqual({ notes: [good], skipped: 12 });
	});
});

describe('mergeBackup', () => {
	const mine = note({ id: 'same', content: 'Mine', updatedAt: 100 });

	it('adds notes the app doesn’t have', () => {
		const other = note({ id: 'other' });
		expect(mergeBackup([mine], [other])).toEqual({
			write: [other],
			added: 1,
			updated: 0,
			unchanged: 0
		});
	});

	it('replaces a note with a newer copy', () => {
		const newer = { ...mine, content: 'Theirs', updatedAt: 200 };
		expect(mergeBackup([mine], [newer])).toEqual({
			write: [newer],
			added: 0,
			updated: 1,
			unchanged: 0
		});
	});

	it('prefers the copy edited last over one that was only moved since', () => {
		const edited = { ...mine, content: 'Edited', editedAt: 150, updatedAt: 150 };
		const moved = { ...mine, editedAt: 100, updatedAt: 300, x: 9 };
		expect(mergeBackup([moved], [edited]).updated).toBe(1);
		expect(mergeBackup([edited], [moved]).unchanged).toBe(1);
	});

	it('keeps the app’s copy when the backup’s is older or the same age', () => {
		const older = { ...mine, content: 'Old', updatedAt: 50 };
		const tie = { ...mine, content: 'Tie' };
		expect(mergeBackup([mine], [older])).toEqual({ write: [], added: 0, updated: 0, unchanged: 1 });
		expect(mergeBackup([mine], [tie])).toEqual({ write: [], added: 0, updated: 0, unchanged: 1 });
	});
});

describe('restoreSummary', () => {
	const none = { added: 0, updated: 0, skipped: 0, unopened: 0 };

	it('leaves out what didn’t happen', () => {
		expect(restoreSummary({ ...none, added: 3 })).toBe('Added 3 notes.');
		expect(restoreSummary({ ...none, updated: 1 })).toBe('Updated 1 note.');
		expect(restoreSummary({ ...none, added: 1, updated: 2 })).toBe('Added 1 note and updated 2.');
	});

	it('adds what couldn’t be read or opened', () => {
		expect(restoreSummary({ added: 3, updated: 1, skipped: 1, unopened: 0 })).toBe(
			"Added 3 notes and updated 1. 1 note couldn't be read."
		);
		expect(restoreSummary({ ...none, added: 2, unopened: 2 })).toBe(
			"Added 2 notes. 2 notes couldn't be opened."
		);
	});
});

describe('restorePreview', () => {
	it('says what a restore will do, and that nothing goes', () => {
		expect(restorePreview(3, 0)).toBe('3 notes will be added. Nothing is deleted.');
		expect(restorePreview(0, 1)).toBe(
			"1 note you already have will be updated to the backup's newer copy. Nothing is deleted."
		);
		expect(restorePreview(1, 2)).toBe(
			"1 note will be added, and 2 you already have will be updated to the backup's newer copies. Nothing is deleted."
		);
	});
});

describe('dayStamp', () => {
	it('is the local day, with two digits each', () => {
		expect(dayStamp(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
		expect(dayStamp(new Date(2026, 11, 12, 0, 1))).toBe('2026-12-12');
	});
});
