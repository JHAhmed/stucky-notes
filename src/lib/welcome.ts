// The sample note the welcome window puts on the desktop: a checklist of
// things to try, in the stored format (src/lib/rows.ts).

/** keys: the new-note hotkey as Kbd shows it, such as ['Ctrl', 'Alt', 'N']. */
export function sampleNoteContent(keys: string[]): string {
	return [
		`- [ ] Make a new note anywhere with ${keys.join(' + ')}`,
		'- [ ] Drag me by my top strip',
		'- [ ] Hover over me to see my buttons',
		'- [ ] Pin me on top of other windows',
		'- [ ] Give me another colour',
		'- [ ] Tick tasks off as you go',
		'  - [ ] Press Tab to tuck a task under the one above',
		'- [ ] Click the tray icon to see every note in the Dashboard'
	].join('\n');
}
