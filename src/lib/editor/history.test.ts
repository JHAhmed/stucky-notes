import { describe, expect, it } from 'vitest';
import { LIMIT, NoteHistory, PAUSE, historyFor, type Change, type Snapshot } from './history';

const at = (content: string, offset = content.length): Snapshot => ({
	content,
	kind: 'text',
	caret: { index: 0, offset }
});

const state = (content: string) => ({ content, kind: 'text' as const });

/** Types `text` one character at a time from `start`, a few ms apart. */
function type(history: NoteHistory, start: string, text: string, t0 = 0): string {
	let content = start;
	[...text].forEach((char, n) => {
		const next = content + char;
		history.record(at(content), state(next), {
			type: 'insert',
			row: 0,
			boundary: /\s/.test(char),
			at: t0 + n * 50
		});
		content = next;
	});
	return content;
}

const edit = (row = 0, time = 0): Change => ({ type: 'edit', row, at: time });

describe('NoteHistory', () => {
	it('undoes nothing when nothing happened', () => {
		const history = new NoteHistory();
		expect(history.undo(at(''))).toBeNull();
		expect(history.redo(at(''))).toBeNull();
		expect(history.canUndo).toBe(false);
	});

	it('undoes a word, with its space, as one step', () => {
		const history = new NoteHistory();
		const content = type(history, '', 'hello world');
		expect(history.undo(at(content))?.content).toBe('hello ');
		expect(history.undo(at('hello '))?.content).toBe('');
		expect(history.canUndo).toBe(false);
	});

	it('starts a new step after a pause', () => {
		const history = new NoteHistory();
		history.record(at(''), state('a'), { type: 'insert', row: 0, at: 0 });
		history.record(at('a'), state('ab'), { type: 'insert', row: 0, at: PAUSE + 1 });
		expect(history.undo(at('ab'))?.content).toBe('a');
	});

	it('keeps typing in another row as its own step', () => {
		const history = new NoteHistory();
		history.record(at('a\n'), state('ab\n'), { type: 'insert', row: 0, at: 0 });
		history.record(at('ab\n'), state('ab\nc'), { type: 'insert', row: 1, at: 10 });
		expect(history.undo(at('ab\nc'))?.content).toBe('ab\n');
	});

	it('never groups deletes with inserts', () => {
		const history = new NoteHistory();
		history.record(at('ab'), state('abc'), { type: 'insert', row: 0, at: 0 });
		history.record(at('abc'), state('ab'), { type: 'delete', row: 0, at: 10 });
		history.record(at('ab'), state('a'), { type: 'delete', row: 0, at: 20 });
		expect(history.undo(at('a'))?.content).toBe('abc');
		expect(history.undo(at('abc'))?.content).toBe('ab');
	});

	it('makes every edit its own step, and ends any typing step', () => {
		const history = new NoteHistory();
		history.record(at('a'), state('ab'), { type: 'insert', row: 0, at: 0 });
		history.record(at('ab'), state('ab\n'), edit(0, 10));
		history.record(at('ab\n'), state('ab\n\n'), edit(1, 20));
		history.record(at('ab\n\n'), state('ab\n\nc'), { type: 'insert', row: 2, at: 30 });
		expect(history.undo(at('ab\n\nc'))?.content).toBe('ab\n\n');
		expect(history.undo(at('ab\n\n'))?.content).toBe('ab\n');
		expect(history.undo(at('ab\n'))?.content).toBe('ab');
		expect(history.undo(at('ab'))?.content).toBe('a');
	});

	it('gives back the caret from before the change', () => {
		const history = new NoteHistory();
		history.record({ content: 'ab', kind: 'text', caret: { index: 0, offset: 1 } }, state('b'), {
			type: 'delete',
			row: 0,
			at: 0
		});
		expect(history.undo(at('b'))?.caret).toEqual({ index: 0, offset: 1 });
	});

	it('redoes what undo left, until something new happens', () => {
		const history = new NoteHistory();
		history.record(at('a'), state('a\n'), edit());
		history.record(at('a\n'), state('a\n\n'), edit());
		const back = history.undo(at('a\n\n'));
		expect(back?.content).toBe('a\n');
		expect(history.redo(at('a\n'))?.content).toBe('a\n\n');
		history.undo(at('a\n\n'));
		history.record(at('a\n'), state('a\nb'), { type: 'insert', row: 1, at: 99 });
		expect(history.canRedo).toBe(false);
	});

	it('undoes a kind switch', () => {
		const history = new NoteHistory();
		history.record(
			{ content: 'milk', kind: 'text', caret: null },
			{ content: '- [ ] milk', kind: 'checklist' },
			edit()
		);
		expect(history.undo({ content: '- [ ] milk', kind: 'checklist', caret: null })).toMatchObject({
			content: 'milk',
			kind: 'text'
		});
	});

	it('ignores a change that changed nothing', () => {
		const history = new NoteHistory();
		history.record(at('a'), state('a'), edit());
		expect(history.canUndo).toBe(false);
	});

	it('keeps the last LIMIT steps', () => {
		const history = new NoteHistory();
		let content = '';
		for (let n = 0; n < LIMIT + 5; n++) {
			history.record(at(content), state(content + '\n'), edit());
			content += '\n';
		}
		let steps = 0;
		while (history.undo(at(content))) steps++;
		expect(steps).toBe(LIMIT);
	});

	it('clears when another window changed the note', () => {
		const history = new NoteHistory();
		history.record(at('a'), state('ab'), edit());
		history.loaded(state('ab'));
		expect(history.canUndo).toBe(true);
		history.loaded(state('ab, from elsewhere'));
		expect(history.canUndo).toBe(false);
	});

	it('keeps its steps when the editor reloads what undo restored', () => {
		const history = new NoteHistory();
		history.record(at('a'), state('ab'), edit());
		history.record(at('ab'), state('abc'), edit());
		history.undo(at('abc'));
		history.loaded(state('ab'));
		expect(history.canUndo).toBe(true);
		expect(history.canRedo).toBe(true);
	});
});

describe('historyFor', () => {
	it('keeps one history per note', () => {
		expect(historyFor('one')).toBe(historyFor('one'));
		expect(historyFor('one')).not.toBe(historyFor('two'));
	});
});
