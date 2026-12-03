import { noteName } from './dashboard';
import { NOTE_COLORS, NOTE_KINDS, NOTE_LAYERS, type Note } from './notes';

/** One Markdown file: its name without ".md", and its text. */
export type ExportFile = { name: string; content: string };

const RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;

// The note's name (title, else first line), made one Windows accepts: no
// <>:"/\|?* or control characters, no trailing dots or spaces, 60 characters
// at most.
function fileName(note: Note): string {
	const name = noteName(note)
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

/** A whole backup: every note, the Trash included, as one JSON file. */
export type Backup = { app: 'stucky-notes'; format: 1; exportedAt: number; notes: Note[] };

/** "2026-11-28", in your local time, for file names. */
export function dayStamp(date: Date): string {
	const two = (n: number) => String(n).padStart(2, '0');
	return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

export function makeBackup(notes: Note[], now: number): string {
	const backup: Backup = { app: 'stucky-notes', format: 1, exportedAt: now, notes };
	return JSON.stringify(backup, null, 2);
}

type Fields = Record<string, unknown>;

const isNumber = (value: unknown): value is number => Number.isFinite(value);
const numberOrNull = (value: unknown) => value === null || isNumber(value);
const stringOrNull = (value: unknown) => value === null || typeof value === 'string';
const isOneOf = <T>(value: unknown, options: readonly T[]) => options.includes(value as T);

// A note id becomes part of its window's name, which allows only these.
const NOTE_ID = /^[A-Za-z0-9_-]{1,64}$/;

// Field by field, since the file may have been edited by hand or come from
// somewhere else. Extra fields are dropped.
function readNote(raw: unknown): Note | null {
	if (typeof raw !== 'object' || raw === null) return null;
	const n = raw as Fields;
	const valid =
		typeof n.id === 'string' &&
		NOTE_ID.test(n.id) &&
		isOneOf(n.kind, NOTE_KINDS) &&
		typeof n.content === 'string' &&
		isOneOf(n.color, NOTE_COLORS) &&
		isOneOf(n.layer, NOTE_LAYERS) &&
		typeof n.visible === 'boolean' &&
		[n.x, n.y, n.width, n.height, n.scale, n.homeX, n.homeY, n.deletedAt].every(numberOrNull) &&
		stringOrNull(n.homeMonitor) &&
		isNumber(n.createdAt) &&
		isNumber(n.updatedAt) &&
		// 1.1's fields; a 1.0 backup has neither.
		(n.editedAt === undefined || isNumber(n.editedAt)) &&
		(n.hideCompleted === undefined || typeof n.hideCompleted === 'boolean') &&
		// 1.2's fields; a 1.0 or 1.1 backup has none of them.
		(n.title === undefined || typeof n.title === 'string') &&
		(n.wakeAt === undefined || numberOrNull(n.wakeAt)) &&
		(n.position === undefined || isNumber(n.position));
	if (!valid) return null;
	const note = n as Partial<Note> &
		Omit<Note, 'editedAt' | 'hideCompleted' | 'title' | 'wakeAt' | 'position'>;
	const editedAt = note.editedAt ?? note.updatedAt;
	return {
		id: note.id,
		kind: note.kind,
		content: note.content,
		color: note.color,
		layer: note.layer,
		visible: note.visible,
		x: note.x,
		y: note.y,
		width: note.width,
		height: note.height,
		scale: note.scale,
		homeX: note.homeX,
		homeY: note.homeY,
		homeMonitor: note.homeMonitor,
		hideCompleted: note.hideCompleted ?? false,
		title: note.title ?? '',
		wakeAt: note.wakeAt ?? null,
		// Where the migration starts notes: in order of their last edit.
		position: note.position ?? -editedAt,
		createdAt: note.createdAt,
		updatedAt: note.updatedAt,
		editedAt,
		deletedAt: note.deletedAt
	};
}

const NOT_A_BACKUP = "That file isn't a Stucky Notes backup.";

/** Throws a sentence you can act on when the file isn't a backup we can read.
 *  Broken notes are skipped and counted. */
export function parseBackup(text: string): { notes: Note[]; skipped: number } {
	let raw: unknown;
	try {
		raw = JSON.parse(text);
	} catch {
		throw new Error(NOT_A_BACKUP);
	}
	const file = (typeof raw === 'object' && raw !== null ? raw : {}) as Fields;
	if (file.app !== 'stucky-notes' || !isNumber(file.format) || !Array.isArray(file.notes)) {
		throw new Error(NOT_A_BACKUP);
	}
	if (file.format > 1) {
		throw new Error('This backup is from a newer Stucky Notes. Update the app, then try again.');
	}
	const notes = file.notes.map(readNote).filter((note) => note !== null);
	return { notes, skipped: file.notes.length - notes.length };
}

/** What a restore would do: the notes to write, and how many of each kind. */
export type Merge = { write: Note[]; added: number; updated: number; unchanged: number };

/**
 * The more recently edited copy wins: a note you changed beats one that was
 * only moved or hidden since. Equal edits fall back to any change (updatedAt);
 * a full tie keeps the app's copy. Notes only in the app are untouched.
 */
export function mergeBackup(current: Note[], incoming: Note[]): Merge {
	const mine = new Map(current.map((note) => [note.id, note]));
	const merge: Merge = { write: [], added: 0, updated: 0, unchanged: 0 };
	for (const note of incoming) {
		const have = mine.get(note.id);
		if (!have) {
			merge.write.push(note);
			merge.added += 1;
		} else if (
			note.editedAt > have.editedAt ||
			(note.editedAt === have.editedAt && note.updatedAt > have.updatedAt)
		) {
			merge.write.push(note);
			merge.updated += 1;
		} else {
			merge.unchanged += 1;
		}
	}
	return merge;
}

const notes = (n: number) => (n === 1 ? '1 note' : `${n} notes`);

/**
 * A restore's result, without the parts that didn't happen (D-40):
 * "Added 3 notes and updated 1. 1 note couldn't be read."
 */
export function restoreSummary(counts: {
	added: number;
	updated: number;
	skipped: number;
	unopened: number;
}): string {
	const { added, updated, skipped, unopened } = counts;
	let text =
		added > 0 && updated > 0
			? `Added ${notes(added)} and updated ${updated}.`
			: added > 0
				? `Added ${notes(added)}.`
				: `Updated ${notes(updated)}.`;
	if (skipped > 0) text += ` ${notes(skipped)} couldn't be read.`;
	if (unopened > 0) text += ` ${notes(unopened)} couldn't be opened.`;
	return text;
}

/** The restore dialog's body: what will happen, before you confirm. */
export function restorePreview(added: number, updated: number): string {
	const copy = updated === 1 ? 'copy' : 'copies';
	const update = `you already have will be updated to the backup's newer ${copy}`;
	const parts =
		added > 0 && updated > 0
			? `${notes(added)} will be added, and ${updated} ${update}`
			: added > 0
				? `${notes(added)} will be added`
				: `${notes(updated)} ${update}`;
	return `${parts}. Nothing is deleted.`;
}
