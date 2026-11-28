export type NoteKind = 'text' | 'checklist';
export type NoteColor = 'yellow' | 'mint' | 'sky' | 'pink' | 'lilac' | 'peach';
export type NoteLayer = 'desktop' | 'top';

export const NOTE_KINDS: readonly NoteKind[] = ['text', 'checklist'];
/** In the order the colour picker shows them. */
export const NOTE_COLORS: readonly NoteColor[] = [
	'yellow',
	'mint',
	'sky',
	'pink',
	'lilac',
	'peach'
];
export const NOTE_LAYERS: readonly NoteLayer[] = ['desktop', 'top'];

export type Note = {
	id: string;
	kind: NoteKind;
	content: string;
	color: NoteColor;
	layer: NoteLayer;
	visible: boolean;
	/** Window rect in physical pixels; null until the note is first placed. */
	x: number | null;
	y: number | null;
	width: number | null;
	height: number | null;
	/** The monitor scale factor the rect was saved at. */
	scale: number | null;
	/** Where the user last put the note, and that monitor's rect ("x,y,width,height"). */
	homeX: number | null;
	homeY: number | null;
	homeMonitor: string | null;
	createdAt: number;
	updatedAt: number;
	/** Set while the note is in the Trash. */
	deletedAt: number | null;
};

/** The fields a caller may change. */
export type NoteChanges = Partial<Omit<Note, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>>;

/**
 * What the notes functions need from a database. The Tauri SQL plugin's
 * Database fits this shape; tests pass an in-memory SQLite instead.
 */
export interface Db {
	select<T>(sql: string, params?: unknown[]): Promise<T>;
	execute(sql: string, params?: unknown[]): Promise<unknown>;
}

type NoteRow = {
	id: string;
	kind: NoteKind;
	content: string;
	color: NoteColor;
	layer: NoteLayer;
	visible: number;
	x: number | null;
	y: number | null;
	width: number | null;
	height: number | null;
	scale: number | null;
	home_x: number | null;
	home_y: number | null;
	home_monitor: string | null;
	created_at: number;
	updated_at: number;
	deleted_at: number | null;
};

// Which column each changeable field lives in.
const COLUMNS = {
	kind: 'kind',
	content: 'content',
	color: 'color',
	layer: 'layer',
	visible: 'visible',
	x: 'x',
	y: 'y',
	width: 'width',
	height: 'height',
	scale: 'scale',
	homeX: 'home_x',
	homeY: 'home_y',
	homeMonitor: 'home_monitor'
} as const satisfies Record<keyof NoteChanges, string>;

type Field = keyof typeof COLUMNS;

function fromRow(row: NoteRow): Note {
	return {
		id: row.id,
		kind: row.kind,
		content: row.content,
		color: row.color,
		layer: row.layer,
		visible: row.visible === 1,
		x: row.x,
		y: row.y,
		width: row.width,
		height: row.height,
		scale: row.scale,
		homeX: row.home_x,
		homeY: row.home_y,
		homeMonitor: row.home_monitor,
		createdAt: row.created_at,
		updatedAt: row.updated_at,
		deletedAt: row.deleted_at
	};
}

/** The known fields that have a value, ready to bind. SQLite has no booleans, so true/false become 1/0. */
function changedFields(changes: NoteChanges): [Field, unknown][] {
	return Object.entries(changes)
		.filter(([key, value]) => key in COLUMNS && value !== undefined)
		.map(([key, value]) => [key as Field, typeof value === 'boolean' ? Number(value) : value]);
}

export async function getNote(db: Db, id: string): Promise<Note | null> {
	const rows = await db.select<NoteRow[]>('SELECT * FROM notes WHERE id = $1', [id]);
	return rows.length > 0 ? fromRow(rows[0]) : null;
}

export async function createNote(
	db: Db,
	init: NoteChanges = {},
	now = Date.now(),
	// Rust picks the id when it opens a new note's window (Ctrl+Alt+N).
	id: string = crypto.randomUUID()
): Promise<Note> {
	const fields = changedFields(init);
	const columns = ['id', 'created_at', 'updated_at', ...fields.map(([key]) => COLUMNS[key])];
	const placeholders = columns.map((_, i) => `$${i + 1}`);
	await db.execute(
		`INSERT INTO notes (${columns.join(', ')}) VALUES (${placeholders.join(', ')})`,
		[id, now, now, ...fields.map(([, value]) => value)]
	);
	const note = await getNote(db, id);
	if (!note) throw new Error(`Note ${id} was not saved`);
	return note;
}

export async function updateNote(
	db: Db,
	id: string,
	changes: NoteChanges,
	now = Date.now()
): Promise<void> {
	const fields = changedFields(changes);
	if (fields.length === 0) return;
	// $1 is the id and $2 the time, so the changed fields start at $3.
	const assignments = fields.map(([key], i) => `${COLUMNS[key]} = $${i + 3}`);
	await db.execute(`UPDATE notes SET updated_at = $2, ${assignments.join(', ')} WHERE id = $1`, [
		id,
		now,
		...fields.map(([, value]) => value)
	]);
}

export async function listNotes(db: Db): Promise<Note[]> {
	const rows = await db.select<NoteRow[]>(
		'SELECT * FROM notes WHERE deleted_at IS NULL ORDER BY updated_at DESC'
	);
	return rows.map(fromRow);
}

export async function listTrash(db: Db): Promise<Note[]> {
	const rows = await db.select<NoteRow[]>(
		'SELECT * FROM notes WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC'
	);
	return rows.map(fromRow);
}

export async function trashNote(db: Db, id: string, now = Date.now()): Promise<void> {
	await db.execute(
		'UPDATE notes SET deleted_at = $2, updated_at = $2 WHERE id = $1 AND deleted_at IS NULL',
		[id, now]
	);
}

export async function restoreNote(db: Db, id: string, now = Date.now()): Promise<void> {
	await db.execute(
		'UPDATE notes SET deleted_at = NULL, updated_at = $2 WHERE id = $1 AND deleted_at IS NOT NULL',
		[id, now]
	);
}

/** "Show all notes" in the tray: every hidden note outside the Trash becomes visible. */
export async function showAllNotes(db: Db, now = Date.now()): Promise<void> {
	await db.execute(
		'UPDATE notes SET visible = 1, updated_at = $1 WHERE visible = 0 AND deleted_at IS NULL',
		[now]
	);
}

/** Only notes already in the Trash can be deleted for good. */
export async function deleteForever(db: Db, id: string): Promise<void> {
	await db.execute('DELETE FROM notes WHERE id = $1 AND deleted_at IS NOT NULL', [id]);
}

export async function emptyTrash(db: Db): Promise<void> {
	await db.execute('DELETE FROM notes WHERE deleted_at IS NOT NULL');
}

/** Restore: writes the note exactly as given, times and Trash state included,
 *  adding it or replacing the one with the same id. */
export async function upsertNote(db: Db, note: Note): Promise<void> {
	const row: Record<string, unknown> = { id: note.id };
	for (const column of Object.values(COLUMNS)) row[column] = null;
	for (const [key, value] of changedFields(note)) row[COLUMNS[key]] = value;
	row.created_at = note.createdAt;
	row.updated_at = note.updatedAt;
	row.deleted_at = note.deletedAt;
	const columns = Object.keys(row);
	const placeholders = columns.map((_, i) => `$${i + 1}`);
	const updates = columns.filter((c) => c !== 'id').map((c) => `${c} = excluded.${c}`);
	await db.execute(
		`INSERT INTO notes (${columns.join(', ')}) VALUES (${placeholders.join(', ')})
		 ON CONFLICT (id) DO UPDATE SET ${updates.join(', ')}`,
		Object.values(row)
	);
}
