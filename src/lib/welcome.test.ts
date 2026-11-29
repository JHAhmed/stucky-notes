import { describe, expect, it } from 'vitest';
import { parseRows, serializeRows } from './rows';
import { sampleNoteContent } from './welcome';

describe('sampleNoteContent', () => {
	const content = sampleNoteContent(['Ctrl', 'Alt', 'N']);
	const rows = parseRows(content, 'checklist');

	it('names the hotkey you have', () => {
		expect(rows[0].text).toContain('Ctrl + Alt + N');
		expect(sampleNoteContent(['Ctrl', 'Shift', 'J'])).toContain('Ctrl + Shift + J');
	});

	it('is a checklist with nothing ticked and one sub-task', () => {
		expect(rows.length).toBeGreaterThan(4);
		expect(rows.every((row) => !row.done)).toBe(true);
		expect(rows.filter((row) => row.indent === 1)).toHaveLength(1);
	});

	it('survives the editor saving it back', () => {
		expect(serializeRows(rows, 'checklist')).toBe(content);
	});
});
