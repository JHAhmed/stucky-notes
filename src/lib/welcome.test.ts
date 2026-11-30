import { describe, expect, it } from 'vitest';
import { parseRows, serializeRows } from './rows';
import { sampleNoteContent } from './welcome';

describe('sampleNoteContent', () => {
	const content = sampleNoteContent(['Ctrl', 'Alt', 'N']);
	const rows = parseRows(content, 'checklist');

	it('names the hotkey you have', () => {
		expect(rows[0].text).toContain('Ctrl+Alt+N');
		expect(sampleNoteContent(['Ctrl', 'Shift', 'J'])).toContain('Ctrl+Shift+J');
	});

	it('sends you to Settings when another app holds the keys', () => {
		const taken = parseRows(sampleNoteContent([]), 'checklist');
		expect(taken[0].text).toBe('Pick a new-note shortcut in Settings');
		expect(taken).toHaveLength(6);
	});

	it('is a checklist with nothing ticked and one sub-task', () => {
		expect(rows.length).toBeGreaterThan(4);
		expect(rows.every((row) => !row.done)).toBe(true);
		expect(rows.filter((row) => row.indent === 1)).toHaveLength(1);
	});

	it('is six lines, so it fits its window even at Large text', () => {
		expect(rows).toHaveLength(6);
	});

	it('never sends you to the tray icon, which Windows 11 hides', () => {
		expect(content).not.toMatch(/tray/i);
	});

	it('survives the editor saving it back', () => {
		expect(serializeRows(rows, 'checklist')).toBe(content);
	});
});
