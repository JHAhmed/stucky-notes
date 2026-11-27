import type { NoteKind } from './notes';

export type Indent = 0 | 1;

/** One line of a note. `id` only lets the editor track rows; it isn't stored. */
export type Row = { id: number; text: string; done: boolean; indent: Indent };

let nextId = 1;

export function newRow(text = '', indent: Indent = 0, done = false): Row {
	return { id: nextId++, text, done, indent };
}

// "- [ ] task" or "- [x] task", with two leading spaces for a sub-task.
const TASK = /^( {2})?- \[( |x)\] ?(.*)$/;

/** Splits stored content into rows. There is always at least one row. */
export function parseRows(content: string, kind: NoteKind): Row[] {
	return content.split('\n').map((line) => {
		if (kind === 'checklist') {
			const task = TASK.exec(line);
			if (task) return newRow(task[3], task[1] ? 1 : 0, task[2] === 'x');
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

/** "n of m sub-tasks ticked" for a parent row, or null for any other row. */
export function progress(rows: Row[], i: number): { done: number; total: number } | null {
	if (rows[i].indent === 1) return null;
	const children = childIndexes(rows, i);
	if (children.length === 0) return null;
	return { done: children.filter((j) => rows[j].done).length, total: children.length };
}
