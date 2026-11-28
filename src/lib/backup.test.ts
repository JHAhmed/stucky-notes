import { describe, expect, it } from 'vitest';
import { markdownFiles } from './backup';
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
		createdAt: 0,
		updatedAt: 0,
		deletedAt: null,
		...changes
	};
}

const names = (notes: Note[]) => markdownFiles(notes).map((file) => file.name);

describe('markdownFiles', () => {
	it('names each file after the note’s first line', () => {
		expect(names([note({ content: 'Groceries\nmilk' })])).toEqual(['Groceries']);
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
