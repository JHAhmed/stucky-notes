// The sample note the welcome window puts on the desktop: a checklist of
// things to try, in the stored format (src/lib/rows.ts).

/** keys: the new-note hotkey as Kbd shows it, such as ['Ctrl', 'Alt', 'N'].
 *  None while another app holds it: the note sends you to Settings instead. */
export function sampleNoteContent(keys: string[]): string {
	return [
		keys.length > 0
			? `- [ ] Press ${keys.join('+')} anywhere for a new note`
			: '- [ ] Pick a new-note shortcut in Settings',
		'- [ ] Drag me by my top strip',
		'- [ ] Hover my top strip for colour, pin and more',
		'- [ ] Tick tasks off as you go',
		'  - [ ] Press Tab to tuck a task under the one above',
		// Not the tray icon: Windows 11 hides a new app's icon in the overflow.
		'- [ ] Open Stucky Notes from the Start menu to see every note'
	].join('\n');
}
