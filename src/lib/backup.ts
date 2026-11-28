import { firstLine } from './dashboard';
import type { Note } from './notes';

/** One Markdown file: its name without ".md", and its text. */
export type ExportFile = { name: string; content: string };

const RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;

// A name Windows accepts: no <>:"/\|?* or control characters, no trailing dots
// or spaces, 60 characters at most.
function fileName(note: Note): string {
	const name = firstLine(note)
		// eslint-disable-next-line no-control-regex
		.replace(/[<>:"/\\|?*\u0000-\u001f\u007f]/g, '')
		.replace(/\s+/g, ' ')
		.trim()
		.slice(0, 60)
		.replace(/[. ]+$/, '');
	if (name === '') return 'Untitled note';
	return RESERVED.test(name) ? `${name} note` : name;
}

/** One .md per note outside the Trash. Content is stored as Markdown already
 *  (checklists as "- [ ] task"), so it goes out as-is. */
export function markdownFiles(notes: Note[]): ExportFile[] {
	// Windows names ignore case, so "Ideas" and "ideas" would collide.
	const taken = new Set<string>();
	return notes
		.filter((note) => note.deletedAt === null)
		.map((note) => {
			const base = fileName(note);
			let name = base;
			for (let n = 2; taken.has(name.toLowerCase()); n += 1) name = `${base} (${n})`;
			taken.add(name.toLowerCase());
			return { name, content: `${note.content.trimEnd()}\n` };
		});
}
