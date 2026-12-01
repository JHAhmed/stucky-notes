import type { NoteKind } from './notes';

export type Indent = 0 | 1;

/** One line of a note. `id` only lets the editor track rows; it isn't stored. */
export type Row = { id: number; text: string; done: boolean; indent: Indent };

let nextId = 1;

export function newRow(text = '', indent: Indent = 0, done = false): Row {
	return { id: nextId++, text, done, indent };
}

// "- [ ] task" or "- [x] task", with two leading spaces for a sub-task.
// Reads "[X]" as ticked too (other tools write it); writes "[x]".
const TASK = /^( {2})?- \[([ xX])\] ?(.*)$/;

/** Windows (\r\n) and old Mac (\r) line endings become \n. */
const lf = (text: string) => text.replace(/\r\n?/g, '\n');

/** Splits stored content into rows. There is always at least one row. */
export function parseRows(content: string, kind: NoteKind): Row[] {
	return lf(content)
		.split('\n')
		.map((line) => {
			if (kind === 'checklist') {
				const task = TASK.exec(line);
				if (task) return newRow(task[3], task[1] ? 1 : 0, task[2] !== ' ');
			}
			return line.startsWith('  ') ? newRow(line.slice(2), 1) : newRow(line);
		});
}

export function serializeRows(rows: Row[], kind: NoteKind): string {
	return rows
		.map((row) => {
			const indent = row.indent ? '  ' : '';
			return kind === 'checklist'
				? `${indent}- [${row.done ? 'x' : ' '}] ${row.text}`
				: indent + row.text;
		})
		.join('\n');
}

/** Rewrites content for the other kind, following the content-format ticket. */
export function convertContent(content: string, from: NoteKind, to: NoteKind): string {
	if (from === to) return content;
	let rows = parseRows(content, from);
	if (to === 'checklist') {
		rows = rows.filter((row) => row.text.trim() !== '').map((row) => ({ ...row, done: false }));
		if (rows.length === 0) rows = [newRow()];
		rows[0] = { ...rows[0], indent: 0 };
	}
	return serializeRows(rows, to);
}

/** The last kind switch, so switching straight back can undo it. */
export type KindSwitch = { id: string; from: NoteKind; before: string; after: string };

/**
 * The text/checklist toggle. Converting loses ticks (to text) and blank lines
 * (to checklist), so the content from before the switch is kept: switch back
 * without editing in between and you get it back exactly.
 */
export function switchKind(
	id: string,
	content: string,
	kind: NoteKind,
	last: KindSwitch | null
): { kind: NoteKind; content: string; last: KindSwitch | null } {
	const to: NoteKind = kind === 'text' ? 'checklist' : 'text';
	if (last && last.id === id && last.from === to && last.after === content) {
		return { kind: to, content: last.before, last: null };
	}
	const after = convertContent(content, kind, to);
	return { kind: to, content: after, last: { id, from: kind, before: content, after } };
}

/** Indexes of the sub-tasks directly under row i. */
function childIndexes(rows: Row[], i: number): number[] {
	const children: number[] = [];
	for (let j = i + 1; j < rows.length && rows[j].indent === 1; j++) children.push(j);
	return children;
}

function parentIndex(rows: Row[], i: number): number {
	for (let j = i - 1; j >= 0; j--) if (rows[j].indent === 0) return j;
	return -1;
}

/** Ticks or unticks row i. Ticking a parent ticks its sub-tasks; unticking a sub-task unticks its parent. */
export function toggleRow(rows: Row[], i: number): Row[] {
	const next = rows.map((row) => ({ ...row }));
	const done = !rows[i].done;
	next[i].done = done;
	if (rows[i].indent === 0 && done) {
		for (const j of childIndexes(rows, i)) next[j].done = true;
	}
	if (rows[i].indent === 1 && !done) {
		const parent = parentIndex(rows, i);
		if (parent !== -1) next[parent].done = false;
	}
	return next;
}

/**
 * The rows a checklist leaves out while it hides ticked items: ticked
 * sub-tasks, and ticked tasks whose sub-tasks are all ticked too. A ticked
 * task with an unticked sub-task stays, or the open sub-task would go with it.
 */
export function completedRows(rows: Row[]): boolean[] {
	return rows.map((row, i) => {
		if (!row.done) return false;
		if (row.indent === 1) return true;
		return childIndexes(rows, i).every((j) => rows[j].done);
	});
}

/** "n of m sub-tasks ticked" for a parent row, or null for any other row. */
export function progress(rows: Row[], i: number): { done: number; total: number } | null {
	if (rows[i].indent === 1) return null;
	const children = childIndexes(rows, i);
	if (children.length === 0) return null;
	return { done: children.filter((j) => rows[j].done).length, total: children.length };
}

/** New rows, plus the row and character the caret should land on. */
export type Edit = { rows: Row[]; focus: { id: number; offset: number } };

function replaceRow(rows: Row[], i: number, row: Row): Row[] {
	return rows.map((existing, j) => (j === i ? row : existing));
}

/** Replaces characters start..end of row i with text. Line breaks in the text split the row. */
export function insertText(rows: Row[], i: number, start: number, end: number, text: string): Edit {
	const row = rows[i];
	const lines = text.replace(/\r\n?/g, '\n').split('\n');
	const before = row.text.slice(0, start);
	const after = row.text.slice(end);

	if (lines.length === 1) {
		const updated = { ...row, text: before + lines[0] + after };
		return {
			rows: replaceRow(rows, i, updated),
			focus: { id: row.id, offset: before.length + lines[0].length }
		};
	}

	const lastLine = lines[lines.length - 1];
	const first = { ...row, text: before + lines[0] };
	const middle = lines.slice(1, -1).map((line) => newRow(line, row.indent));
	const last = newRow(lastLine + after, row.indent);
	// Enter at the very start of a ticked row opens an empty row above it;
	// the tick stays with the words.
	if (first.text === '' && row.done) {
		first.done = false;
		last.done = true;
	}
	return {
		rows: [...rows.slice(0, i), first, ...middle, last, ...rows.slice(i + 1)],
		focus: { id: last.id, offset: lastLine.length }
	};
}

/**
 * A paste into row i. In a checklist, pasted "- [ ]" / "- [x]" lines become
 * items with their ticks and sub-tasks, instead of text inside a new box.
 * Anything else goes in as it is.
 */
export function pasteText(
	rows: Row[],
	i: number,
	start: number,
	end: number,
	text: string,
	kind: NoteKind
): Edit {
	const lines = lf(text).split('\n');
	if (kind !== 'checklist' || !lines.some((line) => TASK.test(line))) {
		return insertText(rows, i, start, end, text);
	}
	const pasted = parseRows(text, 'checklist');
	const row = rows[i];
	const edit = insertText(rows, i, start, end, pasted.map((item) => item.text).join('\n'));
	// The paste fills rows i to i + pasted.length - 1. The first joins the row
	// you pasted into, which keeps its own tick unless it was empty.
	const filled = edit.rows.map((each, j) => {
		const item = pasted[j - i];
		if (!item) return each;
		if (j === i) return row.text === '' ? { ...each, done: item.done } : each;
		return { ...each, done: item.done, indent: Math.max(row.indent, item.indent) as Indent };
	});
	return { ...edit, rows: filled };
}

/**
 * In a text note, two leading spaces on a top-level line mean an indent:
 * that's how parseRows reads them back. So an edit that leaves such a line
 * indents it now, and what you see is what a reload gives (C-19). Returns
 * the same edit when nothing changes. Checklists keep their indent in the
 * "- [ ]" markup, so their text can start with spaces.
 */
export function indentLeadingSpaces(edit: Edit, kind: NoteKind): Edit {
	const spaced = (row: Row) => row.indent === 0 && row.text.startsWith('  ');
	if (kind !== 'text' || !edit.rows.some(spaced)) return edit;
	const rows = edit.rows.map((row) =>
		spaced(row) ? { ...row, text: row.text.slice(2), indent: 1 as const } : row
	);
	const moved = edit.rows.find((row) => row.id === edit.focus.id);
	const offset = moved && spaced(moved) ? Math.max(0, edit.focus.offset - 2) : edit.focus.offset;
	return { rows, focus: { id: edit.focus.id, offset } };
}

/** Makes row i a sub-task of the row above. */
export function indentRow(rows: Row[], i: number, offset: number): Edit | null {
	const row = rows[i];
	const hasSubTasks = rows[i + 1]?.indent === 1;
	if (i === 0 || row.indent === 1 || hasSubTasks) return null;
	return { rows: replaceRow(rows, i, { ...row, indent: 1 }), focus: { id: row.id, offset } };
}

/**
 * Alt+Up (-1) or Alt+Down (1): moves row i, keeping the caret where it is. A
 * top-level row moves with its sub-tasks, past the whole block above or below.
 * A sub-task moves one line, and may land under another parent; it never
 * becomes row 0. Ticks never change, so moving back restores the list exactly.
 */
export function moveRow(rows: Row[], i: number, direction: -1 | 1, offset: number): Edit | null {
	const row = rows[i];
	const focus = { id: row.id, offset };
	if (row.indent === 1) {
		const j = i + direction;
		if (j <= 0 || j >= rows.length) return null;
		const next = rows.slice();
		[next[i], next[j]] = [next[j], next[i]];
		return { rows: next, focus };
	}
	// This block is rows[i..end).
	const end = i + 1 + childIndexes(rows, i).length;
	if (direction === -1) {
		if (i === 0) return null;
		// Where the block above starts. Sub-items at the very top with no parent
		// (a text note whose first lines are indented) count as one block.
		const above = Math.max(parentIndex(rows, i), 0);
		return {
			rows: [
				...rows.slice(0, above),
				...rows.slice(i, end),
				...rows.slice(above, i),
				...rows.slice(end)
			],
			focus
		};
	}
	if (end >= rows.length) return null;
	const belowEnd = end + 1 + childIndexes(rows, end).length;
	return {
		rows: [
			...rows.slice(0, i),
			...rows.slice(end, belowEnd),
			...rows.slice(i, end),
			...rows.slice(belowEnd)
		],
		focus
	};
}

export function outdentRow(rows: Row[], i: number, offset: number): Edit | null {
	const row = rows[i];
	if (row.indent === 0) return null;
	return { rows: replaceRow(rows, i, { ...row, indent: 0 }), focus: { id: row.id, offset } };
}

/** The rows without row i. A sub-task left at the top has no parent any more, so it's promoted. */
function withoutRow(rows: Row[], i: number): Row[] {
	const remaining = rows.filter((_, j) => j !== i);
	if (remaining[0].indent === 1) remaining[0] = { ...remaining[0], indent: 0 };
	return remaining;
}

/** Deletes row i (used for Backspace in an empty row). */
export function removeRow(rows: Row[], i: number): Edit | null {
	if (rows.length === 1) return null;
	const target = i > 0 ? rows[i - 1] : rows[1];
	return {
		rows: withoutRow(rows, i),
		focus: { id: target.id, offset: i > 0 ? target.text.length : 0 }
	};
}

/** Ctrl+X with nothing selected: removes row i, keeping the caret's column on the row that takes its place. */
export function cutRow(rows: Row[], i: number, offset: number): Edit {
	if (rows.length === 1) {
		const emptied = { ...rows[0], text: '', done: false };
		return { rows: [emptied], focus: { id: emptied.id, offset: 0 } };
	}
	const remaining = withoutRow(rows, i);
	const target = remaining[Math.min(i, remaining.length - 1)];
	return {
		rows: remaining,
		focus: { id: target.id, offset: Math.min(offset, target.text.length) }
	};
}

/**
 * Joins row i onto the end of an earlier row (Backspace at the start of a
 * row): the one above, or `into` when the rows between are hidden.
 */
export function mergeWithPrevious(rows: Row[], i: number, into = i - 1): Edit | null {
	if (into < 0 || into >= i) return null;
	const target = rows[into];
	const merged = { ...target, text: target.text + rows[i].text };
	return {
		rows: rows.flatMap((row, j) => (j === into ? [merged] : j === i ? [] : [row])),
		focus: { id: target.id, offset: target.text.length }
	};
}
