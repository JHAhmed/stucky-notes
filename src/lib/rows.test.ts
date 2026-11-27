import { describe, expect, it } from 'vitest';
import {
	convertContent,
	cutRow,
	indentRow,
	insertText,
	mergeWithPrevious,
	newRow,
	outdentRow,
	parseRows,
	progress,
	removeRow,
	serializeRows,
	toggleRow,
	type Row
} from './rows';

// Rows without their ids, for comparing.
const shape = (rows: Row[]) => rows.map(({ text, done, indent }) => ({ text, done, indent }));

describe('parseRows and serializeRows', () => {
	it('reads a checklist with ticks and sub-tasks', () => {
		const content = '- [ ] Groceries\n  - [x] Milk\n  - [ ] Bread\n- [x] Call the landlord';
		expect(shape(parseRows(content, 'checklist'))).toEqual([
			{ text: 'Groceries', done: false, indent: 0 },
			{ text: 'Milk', done: true, indent: 1 },
			{ text: 'Bread', done: false, indent: 1 },
			{ text: 'Call the landlord', done: true, indent: 0 }
		]);
	});

	it('writes a checklist back exactly', () => {
		const content = '- [ ] Groceries\n  - [x] Milk\n- [x] Call the landlord';
		expect(serializeRows(parseRows(content, 'checklist'), 'checklist')).toBe(content);
	});

	it('keeps a text note line for line, indents included', () => {
		const content = 'Ideas\n  one\n\nlast';
		expect(serializeRows(parseRows(content, 'text'), 'text')).toBe(content);
	});

	it('reads a checklist line without a box as an unticked task', () => {
		expect(shape(parseRows('just words', 'checklist'))).toEqual([
			{ text: 'just words', done: false, indent: 0 }
		]);
	});

	it('gives an empty note one empty row', () => {
		expect(shape(parseRows('', 'text'))).toEqual([{ text: '', done: false, indent: 0 }]);
	});

	it('gives every row its own id', () => {
		const [a, b] = parseRows('a\nb', 'text');
		expect(a.id).not.toBe(b.id);
	});
});

describe('convertContent', () => {
	it('turns each non-empty line of text into an unticked task', () => {
		expect(convertContent('Milk\n\n  Bread\n', 'text', 'checklist')).toBe(
			'- [ ] Milk\n  - [ ] Bread'
		);
	});

	it('drops the boxes and keeps sub-task indents going back to text', () => {
		expect(convertContent('- [x] Milk\n  - [ ] Bread', 'checklist', 'text')).toBe('Milk\n  Bread');
	});

	it('never starts a checklist with a sub-task', () => {
		expect(convertContent('  Bread', 'text', 'checklist')).toBe('- [ ] Bread');
	});

	it('turns an empty text note into one empty task', () => {
		expect(convertContent('', 'text', 'checklist')).toBe('- [ ] ');
	});
});

describe('toggleRow and progress', () => {
	const list = () =>
		parseRows('- [ ] Groceries\n  - [ ] Milk\n  - [x] Bread\n- [ ] Call', 'checklist');

	it('ticks a parent and all its sub-tasks', () => {
		expect(toggleRow(list(), 0).map((row) => row.done)).toEqual([true, true, true, false]);
	});

	it('unticks the parent when a sub-task is unticked', () => {
		const ticked = toggleRow(list(), 0);
		expect(toggleRow(ticked, 2).map((row) => row.done)).toEqual([false, true, false, false]);
	});

	it('leaves sub-tasks alone when a parent is unticked', () => {
		const ticked = toggleRow(list(), 0);
		expect(toggleRow(ticked, 0).map((row) => row.done)).toEqual([false, true, true, false]);
	});

	it('does not tick a parent when its last sub-task is ticked', () => {
		expect(toggleRow(list(), 1).map((row) => row.done)).toEqual([false, true, true, false]);
	});

	it('counts a parent’s ticked sub-tasks', () => {
		expect(progress(list(), 0)).toEqual({ done: 1, total: 2 });
	});

	it('has no count for sub-tasks or rows without sub-tasks', () => {
		expect(progress(list(), 1)).toBeNull();
		expect(progress(list(), 3)).toBeNull();
	});

	it('keeps row ids when toggling', () => {
		const rows = [newRow('a')];
		expect(toggleRow(rows, 0)[0].id).toBe(rows[0].id);
	});
});

describe('insertText', () => {
	it('splits a row where Enter is pressed', () => {
		const rows = parseRows('  - [x] Milk and bread', 'checklist');
		const edit = insertText(rows, 0, 9, 9, '\n');
		expect(shape(edit.rows)).toEqual([
			{ text: 'Milk and ', done: true, indent: 1 },
			{ text: 'bread', done: false, indent: 1 }
		]);
		expect(edit.focus).toEqual({ id: edit.rows[1].id, offset: 0 });
	});

	it('keeps the tick with the words when Enter is pressed at the start of a row', () => {
		const edit = insertText(parseRows('- [x] Milk', 'checklist'), 0, 0, 0, '\n');
		expect(shape(edit.rows)).toEqual([
			{ text: '', done: false, indent: 0 },
			{ text: 'Milk', done: true, indent: 0 }
		]);
	});

	it('replaces the selection with pasted text', () => {
		const edit = insertText(parseRows('Hello world', 'text'), 0, 6, 11, 'there');
		expect(shape(edit.rows)).toEqual([{ text: 'Hello there', done: false, indent: 0 }]);
		expect(edit.focus.offset).toBe(11);
	});

	it('pastes several lines as several rows', () => {
		const edit = insertText(parseRows('ab', 'text'), 0, 1, 1, 'one\r\ntwo\nthree');
		expect(shape(edit.rows).map((row) => row.text)).toEqual(['aone', 'two', 'threeb']);
		expect(edit.focus).toEqual({ id: edit.rows[2].id, offset: 5 });
	});
});

describe('indentRow and outdentRow', () => {
	const list = () => parseRows('- [ ] A\n- [ ] B\n  - [ ] B1\n- [ ] C', 'checklist');

	it('indents a row under the one above', () => {
		const edit = indentRow(list(), 3, 1);
		expect(edit?.rows[3].indent).toBe(1);
		expect(edit?.focus).toEqual({ id: edit?.rows[3].id, offset: 1 });
	});

	it('never indents the first row, a sub-task, or a row with sub-tasks', () => {
		expect(indentRow(list(), 0, 0)).toBeNull();
		expect(indentRow(list(), 2, 0)).toBeNull();
		expect(indentRow(list(), 1, 0)).toBeNull();
	});

	it('outdents a sub-task, and does nothing to a top-level row', () => {
		expect(outdentRow(list(), 2, 0)?.rows[2].indent).toBe(0);
		expect(outdentRow(list(), 1, 0)).toBeNull();
	});
});

describe('removeRow and mergeWithPrevious', () => {
	it('removes a row and puts the caret at the end of the row above', () => {
		const rows = parseRows('Milk\n\nBread', 'text');
		const edit = removeRow(rows, 1);
		expect(shape(edit?.rows ?? []).map((row) => row.text)).toEqual(['Milk', 'Bread']);
		expect(edit?.focus).toEqual({ id: rows[0].id, offset: 4 });
	});

	it('keeps the last row', () => {
		expect(removeRow(parseRows('', 'text'), 0)).toBeNull();
	});

	it('promotes a sub-task that would end up first', () => {
		const rows = parseRows('- [ ] \n  - [ ] Milk', 'checklist');
		expect(removeRow(rows, 0)?.rows[0].indent).toBe(0);
	});

	it('joins a row onto the end of the one above', () => {
		const rows = parseRows('Milk\nBread', 'text');
		const edit = mergeWithPrevious(rows, 1);
		expect(shape(edit?.rows ?? []).map((row) => row.text)).toEqual(['MilkBread']);
		expect(edit?.focus).toEqual({ id: rows[0].id, offset: 4 });
		expect(mergeWithPrevious(rows, 0)).toBeNull();
	});
});

describe('cutRow', () => {
	it('removes the row and keeps the caret’s column on the row that takes its place', () => {
		const rows = parseRows('Milk\nBread\nEggs', 'text');
		const edit = cutRow(rows, 1, 3);
		expect(shape(edit.rows).map((row) => row.text)).toEqual(['Milk', 'Eggs']);
		expect(edit.focus).toEqual({ id: rows[2].id, offset: 3 });
	});

	it('moves up to the new last row when the last row is cut', () => {
		const rows = parseRows('Milk\nBread', 'text');
		expect(cutRow(rows, 1, 5).focus).toEqual({ id: rows[0].id, offset: 4 });
	});

	it('empties the only row instead of removing it', () => {
		const edit = cutRow(parseRows('- [x] Milk', 'checklist'), 0, 2);
		expect(shape(edit.rows)).toEqual([{ text: '', done: false, indent: 0 }]);
		expect(edit.focus.offset).toBe(0);
	});

	it('promotes a sub-task that would end up first', () => {
		const rows = parseRows('- [ ] Groceries\n  - [ ] Milk', 'checklist');
		expect(cutRow(rows, 0, 0).rows[0].indent).toBe(0);
	});
});
