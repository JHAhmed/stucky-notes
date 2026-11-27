import { describe, expect, it } from 'vitest';
import {
	convertContent,
	newRow,
	parseRows,
	progress,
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
