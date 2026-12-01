import { describe, expect, it } from 'vitest';
import {
	completedRows,
	convertContent,
	cutRow,
	indentLeadingSpaces,
	indentRow,
	insertText,
	mergeWithPrevious,
	moveRow,
	newRow,
	outdentRow,
	parseRows,
	pasteText,
	progress,
	removeRow,
	serializeRows,
	switchKind,
	toggleRow,
	type Row
} from './rows';

describe('switchKind', () => {
	const checklist = '- [x] Milk\n  - [x] Oat\n- [ ] Bread';

	it('gets ticks back when you switch straight back', () => {
		const toText = switchKind('a', checklist, 'checklist', null);
		expect(toText.content).toBe('Milk\n  Oat\nBread');
		const back = switchKind('a', toText.content, toText.kind, toText.last);
		expect(back).toEqual({ kind: 'checklist', content: checklist, last: null });
	});

	it('gets blank lines back when you switch straight back', () => {
		const text = 'Groceries\n\nMilk\n\n\nBread';
		const toList = switchKind('a', text, 'text', null);
		expect(toList.content).toBe('- [ ] Groceries\n- [ ] Milk\n- [ ] Bread');
		expect(switchKind('a', toList.content, 'checklist', toList.last).content).toBe(text);
	});

	it('converts as usual once you have edited in between, or for another note', () => {
		const toText = switchKind('a', checklist, 'checklist', null);
		const edited = switchKind('a', toText.content + '\nEggs', 'text', toText.last);
		expect(edited.content).toBe('- [ ] Milk\n  - [ ] Oat\n- [ ] Bread\n- [ ] Eggs');
		const other = switchKind('b', toText.content, 'text', toText.last);
		expect(other.content).toBe('- [ ] Milk\n  - [ ] Oat\n- [ ] Bread');
	});
});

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

	// C-20: a backup edited on Windows, or a list written by another tool.
	it('reads Windows line endings', () => {
		expect(shape(parseRows('- [ ] Milk\r\n- [x] Eggs', 'checklist'))).toEqual([
			{ text: 'Milk', done: false, indent: 0 },
			{ text: 'Eggs', done: true, indent: 0 }
		]);
		expect(parseRows('one\r\ntwo\rthree', 'text').map((row) => row.text)).toEqual([
			'one',
			'two',
			'three'
		]);
	});

	it('reads a capital X as ticked, and writes it back as x', () => {
		const rows = parseRows('- [X] Milk\n  - [X] Oat', 'checklist');
		expect(shape(rows)).toEqual([
			{ text: 'Milk', done: true, indent: 0 },
			{ text: 'Oat', done: true, indent: 1 }
		]);
		expect(serializeRows(rows, 'checklist')).toBe('- [x] Milk\n  - [x] Oat');
	});
});

// C-19: two leading spaces mean an indent when a text note loads, so the
// editor indents as you type them, and a reload gives back what you saw.
describe('indentLeadingSpaces', () => {
	it('indents a top-level text line that starts with two spaces', () => {
		const rows = [newRow('Intro'), newRow('  code()')];
		const edit = indentLeadingSpaces({ rows, focus: { id: rows[1].id, offset: 3 } }, 'text');
		expect(shape(edit.rows)).toEqual([
			{ text: 'Intro', done: false, indent: 0 },
			{ text: 'code()', done: false, indent: 1 }
		]);
		expect(edit.focus).toEqual({ id: rows[1].id, offset: 1 });
		expect(serializeRows(edit.rows, 'text')).toBe('Intro\n  code()');
	});

	it('keeps the caret at the start when it was inside the spaces', () => {
		const rows = [newRow('  x')];
		const edit = indentLeadingSpaces({ rows, focus: { id: rows[0].id, offset: 1 } }, 'text');
		expect(edit.focus.offset).toBe(0);
	});

	it('leaves one space, indented lines, and checklists alone', () => {
		const rows = [newRow(' one'), newRow('  deeper', 1)];
		const edit = { rows, focus: { id: rows[0].id, offset: 0 } };
		expect(indentLeadingSpaces(edit, 'text')).toBe(edit);
		const tasks = { rows: [newRow('  spaced')], focus: edit.focus };
		expect(indentLeadingSpaces(tasks, 'checklist')).toBe(tasks);
	});
});

// C-20: pasting a Markdown checklist into a checklist makes rows, not "- [ ] - [ ] Milk".
describe('pasteText', () => {
	it('turns a pasted checklist into items, with ticks and sub-tasks', () => {
		const edit = pasteText(
			[newRow('')],
			0,
			0,
			0,
			'- [ ] Milk\r\n- [x] Eggs\n  - [ ] Free range',
			'checklist'
		);
		expect(serializeRows(edit.rows, 'checklist')).toBe(
			'- [ ] Milk\n- [x] Eggs\n  - [ ] Free range'
		);
		expect(edit.focus).toEqual({ id: edit.rows[2].id, offset: 'Free range'.length });
	});

	it('drops the markup from one pasted item inside a line', () => {
		const edit = pasteText([newRow('Buy ')], 0, 4, 4, '- [ ] milk', 'checklist');
		expect(serializeRows(edit.rows, 'checklist')).toBe('- [ ] Buy milk');
	});

	it('keeps the tick of an item pasted into an empty row', () => {
		const edit = pasteText([newRow('')], 0, 0, 0, '- [x] Done already', 'checklist');
		expect(serializeRows(edit.rows, 'checklist')).toBe('- [x] Done already');
	});

	it('pastes into a text note as it is', () => {
		const edit = pasteText([newRow('')], 0, 0, 0, '- [ ] Milk\n- [x] Eggs', 'text');
		expect(serializeRows(edit.rows, 'text')).toBe('- [ ] Milk\n- [x] Eggs');
	});

	it('pastes plain lines into a checklist as plain items', () => {
		const edit = pasteText([newRow('')], 0, 0, 0, 'Milk\nEggs', 'checklist');
		expect(serializeRows(edit.rows, 'checklist')).toBe('- [ ] Milk\n- [ ] Eggs');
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

	it('joins past hidden rows onto an earlier one', () => {
		const rows = parseRows('- [ ] Milk\n  - [x] Oat\n- [ ] Bread', 'checklist');
		const edit = mergeWithPrevious(rows, 2, 0);
		expect(shape(edit?.rows ?? []).map((row) => row.text)).toEqual(['MilkBread', 'Oat']);
		expect(edit?.focus).toEqual({ id: rows[0].id, offset: 4 });
	});
});

describe('completedRows', () => {
	const hidden = (content: string) => completedRows(parseRows(content, 'checklist'));

	it('hides ticked tasks and ticked sub-tasks', () => {
		const content = '- [x] Milk\n- [ ] Bread\n  - [x] Rye\n  - [ ] White';
		expect(hidden(content)).toEqual([true, false, true, false]);
	});

	it('keeps a ticked task while one of its sub-tasks is open', () => {
		expect(hidden('- [x] Bread\n  - [x] Rye\n  - [ ] White')).toEqual([false, true, false]);
	});

	it('hides a ticked task with all its sub-tasks ticked', () => {
		expect(hidden('- [x] Bread\n  - [x] Rye\n- [ ] Eggs')).toEqual([true, true, false]);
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

describe('moveRow', () => {
	const list = (content: string) => parseRows(content, 'checklist');
	const texts = (rows: Row[]) => serializeRows(rows, 'checklist');
	const blocks = '- [ ] A\n- [ ] B\n  - [x] b1\n  - [ ] b2\n- [x] C\n  - [x] c1';

	it('moves a top-level row up and down with its sub-tasks, as one block', () => {
		const rows = list(blocks);
		expect(texts(moveRow(rows, 1, -1, 0)!.rows)).toBe(
			'- [ ] B\n  - [x] b1\n  - [ ] b2\n- [ ] A\n- [x] C\n  - [x] c1'
		);
		expect(texts(moveRow(rows, 1, 1, 0)!.rows)).toBe(
			'- [ ] A\n- [x] C\n  - [x] c1\n- [ ] B\n  - [x] b1\n  - [ ] b2'
		);
	});

	it('moves a first sub-task up to the end of the block above', () => {
		expect(texts(moveRow(list(blocks), 2, -1, 0)!.rows)).toBe(
			'- [ ] A\n  - [x] b1\n- [ ] B\n  - [ ] b2\n- [x] C\n  - [x] c1'
		);
	});

	it('moves a last sub-task down to the top of the next block', () => {
		expect(texts(moveRow(list(blocks), 3, 1, 0)!.rows)).toBe(
			'- [ ] A\n- [ ] B\n  - [x] b1\n- [x] C\n  - [ ] b2\n  - [x] c1'
		);
	});

	it('swaps two sub-tasks of one parent', () => {
		expect(texts(moveRow(list(blocks), 2, 1, 0)!.rows)).toBe(
			'- [ ] A\n- [ ] B\n  - [ ] b2\n  - [x] b1\n- [x] C\n  - [x] c1'
		);
	});

	it('does nothing past either end, and never puts a sub-task first', () => {
		const rows = list(blocks);
		expect(moveRow(rows, 0, -1, 0)).toBeNull();
		expect(moveRow(rows, 4, 1, 0)).toBeNull();
		expect(moveRow(rows, 5, 1, 0)).toBeNull();
		expect(moveRow(list('- [ ] A\n  - [ ] a1'), 1, -1, 0)).toBeNull();
	});

	it('never changes a tick, so moving back restores the list', () => {
		const rows = list(blocks);
		const ticks = (all: Row[]) => Object.fromEntries(all.map((row) => [row.id, row.done]));
		for (let i = 0; i < rows.length; i++) {
			for (const direction of [-1, 1] as const) {
				const moved = moveRow(rows, i, direction, 0);
				if (!moved) continue;
				expect(ticks(moved.rows)).toEqual(ticks(rows));
				const at = moved.rows.findIndex((row) => row.id === rows[i].id);
				const back = moveRow(moved.rows, at, direction === 1 ? -1 : 1, 0);
				expect(back && texts(back.rows)).toBe(blocks);
			}
		}
	});

	it('keeps the caret on the moved row, at the same character', () => {
		const rows = list(blocks);
		expect(moveRow(rows, 1, 1, 3)!.focus).toEqual({ id: rows[1].id, offset: 3 });
	});

	it('moves lines in a text note, keeping their indent', () => {
		const rows = parseRows('one\n  sub\ntwo', 'text');
		expect(serializeRows(moveRow(rows, 2, -1, 0)!.rows, 'text')).toBe('two\none\n  sub');
		expect(serializeRows(moveRow(rows, 1, 1, 0)!.rows, 'text')).toBe('one\ntwo\n  sub');
	});
});
