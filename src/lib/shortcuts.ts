// Every key the app answers to, in one place: the shortcuts dialog reads it,
// and anything else that lists keys should too. Add a row only once the key
// works.

/** One way to press it, as Kbd keys. 'Up' and 'Down' draw arrow icons. */
export type Combo = string[];

export type Shortcut = {
	action: string;
	/** When it applies, under the action: "At the start of a line". */
	detail?: string;
	/** Alternatives, shown with "or" between them. */
	combos: Combo[];
	/** A word after the keys: Ctrl + "click". */
	then?: string;
};

export type ShortcutGroup = { label: string; shortcuts: Shortcut[] };

/** The groups, with the new-note keys you picked in Settings. */
export function shortcutGroups(hotkey: string[]): ShortcutGroup[] {
	return [
		{
			label: 'Anywhere',
			shortcuts: [{ action: 'New note, under the mouse', combos: [hotkey] }]
		},
		{
			label: 'In a note',
			shortcuts: [
				{ action: 'New line', combos: [['Enter']] },
				{ action: 'Undo', detail: 'Typing, lines, ticks and more', combos: [['Ctrl', 'Z']] },
				{
					action: 'Redo',
					combos: [
						['Ctrl', 'Y'],
						['Ctrl', 'Shift', 'Z']
					]
				},
				{
					action: 'Join with the line above',
					detail: 'At the start of a line',
					combos: [['Backspace']]
				},
				{
					action: 'Join with the line below',
					detail: 'At the end of a line',
					combos: [['Delete']]
				},
				{ action: 'Cut the whole line', detail: 'With nothing selected', combos: [['Ctrl', 'X']] },
				{ action: 'Copy the whole line', detail: 'With nothing selected', combos: [['Ctrl', 'C']] },
				{ action: 'Move between lines', combos: [['Up'], ['Down']] },
				{
					action: 'Move a line up or down',
					detail: 'A task takes its sub-tasks with it',
					combos: [
						['Alt', 'Up'],
						['Alt', 'Down']
					]
				},
				{ action: 'Open a link', combos: [['Ctrl']], then: 'click' },
				{
					action: 'Leave the text for the header',
					detail: 'Esc again comes back',
					combos: [['Esc']]
				},
				{
					action: 'Bigger or smaller text',
					detail: 'In every note. Works in the Dashboard too',
					combos: [
						['Ctrl', '+'],
						['Ctrl', '-']
					]
				},
				{ action: 'Medium text again', combos: [['Ctrl', '0']] },
				{ action: 'Keep on top, or not', combos: [['Ctrl', 'Shift', 'P']] },
				{ action: 'Hide the note', detail: 'Like ×', combos: [['Ctrl', 'W']] }
			]
		},
		{
			label: 'In a checklist',
			shortcuts: [
				{ action: 'Tick or untick', combos: [['Ctrl', 'Enter']] },
				{ action: 'Make a sub-task', combos: [['Tab']] },
				{
					action: 'Move it back out',
					detail: 'Or Enter on an empty sub-task',
					combos: [['Shift', 'Tab']]
				}
			]
		},
		{
			label: 'Dashboard',
			shortcuts: [
				{ action: 'New note', combos: [['Ctrl', 'N']] },
				{ action: 'Search', combos: [['Ctrl', 'F']] },
				{ action: 'Close the note', combos: [['Esc']] },
				{
					action: 'Undo Move to Trash',
					detail: 'While it says Moved to Trash',
					combos: [['Ctrl', 'Z']]
				},
				{ action: 'Keyboard shortcuts', combos: [['Ctrl', '/']] }
			]
		}
	];
}
