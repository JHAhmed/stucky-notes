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

/** The layer button's name: what a click does, not where the note is (D-34). */
export function layerAction(layer: NoteLayer): string {
	return layer === 'top' ? 'Put on the desktop' : 'Keep on top';
}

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
	/** A checklist hides its ticked items. New notes start with it on. */
	hideCompleted: boolean;
	/** A short title for the header. Empty means none. */
	title: string;
	/** When a note hidden with "Hide until…" comes back. Null while it isn't waiting. */
	wakeAt: number | null;
	/** Its place in the Dashboard's "Your order": smaller comes first. New notes take -now. */
	position: number;
	createdAt: number;
	/** Any change at all, a drag or a hide included. */
	updatedAt: number;
	/** The last change to the words or the kind: what the Dashboard sorts and shows. */
	editedAt: number;
	/** Set while the note is in the Trash. */
	deletedAt: number | null;
};

/** The fields a caller may change. */
export type NoteChanges = Partial<
	Omit<Note, 'id' | 'createdAt' | 'updatedAt' | 'editedAt' | 'deletedAt'>
>;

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
	hide_completed: number;
	title: string;
	wake_at: number | null;
	position: number;
	created_at: number;
	updated_at: number;
	edited_at: number;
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
	homeMonitor: 'home_monitor',
	hideCompleted: 'hide_completed',
	title: 'title',
	wakeAt: 'wake_at',
	position: 'position'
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
		hideCompleted: row.hide_completed === 1,
		title: row.title,
		wakeAt: row.wake_at,
		position: row.position,
		createdAt: row.created_at,
		updatedAt: row.updated_at,
		editedAt: row.edited_at,
		deletedAt: row.deleted_at
	};
}

/** The known fields that have a value, ready to bind. SQLite has no booleans, so true/false become 1/0. */
function changedFields(changes: NoteChanges): [Field, unknown][] {
	return Object.entries(changes)
		.filter(([key, value]) => Object.hasOwn(COLUMNS, key) && value !== undefined)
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
	// New notes hide their ticked items (notes from before 1.1 don't) and go
	// to the top of your order.
	const fields = changedFields({ hideCompleted: true, position: -now, ...init });
	const columns = [
		'id',
		'created_at',
		'updated_at',
		'edited_at',
		...fields.map(([key]) => COLUMNS[key])
	];
	const placeholders = columns.map((_, i) => `$${i + 1}`);
	await db.execute(
		`INSERT INTO notes (${columns.join(', ')}) VALUES (${placeholders.join(', ')})`,
		[id, now, now, now, ...fields.map(([, value]) => value)]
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
	// Showing a note, by any route, cancels its "Hide until…" (R-09).
	if (changes.visible === true && !('wakeAt' in changes)) changes = { ...changes, wakeAt: null };
	const fields = changedFields(changes);
	if (fields.length === 0) return;
	// $1 is the id and $2 the time, so the changed fields start at $3.
	const assignments = fields.map(([key], i) => `${COLUMNS[key]} = $${i + 3}`);
	// edited_at moves only if the words or the kind really differ: hiding a note
	// writes the content it holds, unchanged. SET sees the row's old values.
	const edits = fields.flatMap(([key], i) =>
		EDITS.includes(key) ? [`${COLUMNS[key]} IS NOT $${i + 3}`] : []
	);
	if (edits.length > 0) {
		assignments.push(`edited_at = CASE WHEN ${edits.join(' OR ')} THEN $2 ELSE edited_at END`);
	}
	await db.execute(`UPDATE notes SET updated_at = $2, ${assignments.join(', ')} WHERE id = $1`, [
		id,
		now,
		...fields.map(([, value]) => value)
	]);
}

// The fields that count as editing a note: its words, its kind and its title.
const EDITS: readonly Field[] = ['content', 'kind', 'title'];

export async function listNotes(db: Db): Promise<Note[]> {
	const rows = await db.select<NoteRow[]>(
		'SELECT * FROM notes WHERE deleted_at IS NULL ORDER BY edited_at DESC'
	);
	return rows.map(fromRow);
}

export async function listTrash(db: Db): Promise<Note[]> {
	const rows = await db.select<NoteRow[]>(
		'SELECT * FROM notes WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC'
	);
	return rows.map(fromRow);
}

/** What a backup holds: every note, and the Trash. */
export async function listEverything(db: Db): Promise<Note[]> {
	const [notes, trash] = await Promise.all([listNotes(db), listTrash(db)]);
	return [...notes, ...trash];
}

export async function trashNote(db: Db, id: string, now = Date.now()): Promise<void> {
	await db.execute(
		// A note restored from the Trash comes back hidden, not later on its own.
		'UPDATE notes SET deleted_at = $2, wake_at = NULL, updated_at = $2 WHERE id = $1 AND deleted_at IS NULL',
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
		'UPDATE notes SET visible = 1, wake_at = NULL, updated_at = $1 WHERE visible = 0 AND deleted_at IS NULL',
		[now]
	);
}

/**
 * "Hide until…" (R-09): shows every hidden note whose time has come, outside
 * the Trash, and returns their ids. One statement, so a note wakes once.
 */
export async function wakeDueNotes(db: Db, now = Date.now()): Promise<string[]> {
	const rows = await db.select<{ id: string }[]>(
		`UPDATE notes SET visible = 1, wake_at = NULL, updated_at = $1
		 WHERE wake_at IS NOT NULL AND wake_at <= $1 AND visible = 0 AND deleted_at IS NULL
		 RETURNING id`,
		[now]
	);
	return rows.map((row) => row.id);
}

/** Only notes already in the Trash can be deleted for good. */
export async function deleteForever(db: Db, id: string): Promise<void> {
	await db.execute('DELETE FROM notes WHERE id = $1 AND deleted_at IS NOT NULL', [id]);
}

export async function emptyTrash(db: Db): Promise<void> {
	await db.execute('DELETE FROM notes WHERE deleted_at IS NOT NULL');
}

/**
 * Your order (L-02): each given note's new position. Like `restoreNotes`, one
 * statement with every note in one JSON parameter, so a renumber is all or
 * nothing. A move isn't an edit: `updated_at` moves, `edited_at` doesn't.
 */
export async function setPositions(
	db: Db,
	positions: Map<string, number>,
	now = Date.now()
): Promise<void> {
	if (positions.size === 0) return;
	const moves = JSON.stringify([...positions].map(([id, position]) => ({ id, position })));
	await db.execute(
		`UPDATE notes SET updated_at = $2,
		   position = (SELECT json_extract(value, '$.position') FROM json_each($1)
		               WHERE json_extract(value, '$.id') = notes.id)
		 WHERE id IN (SELECT json_extract(value, '$.id') FROM json_each($1))`,
		[moves, now]
	);
}

/**
 * Tidy (R-11): each note's window position, saved as where it is and where
 * it lives, all in one statement.
 */
export async function setPlaces(
	db: Db,
	places: Map<string, { x: number; y: number }>,
	now = Date.now()
): Promise<void> {
	if (places.size === 0) return;
	const moves = JSON.stringify([...places].map(([id, { x, y }]) => ({ id, x, y })));
	await db.execute(
		`UPDATE notes SET x = p.x, y = p.y, home_x = p.x, home_y = p.y, updated_at = $2
		 FROM (SELECT json_extract(value, '$.id') AS id, json_extract(value, '$.x') AS x,
		              json_extract(value, '$.y') AS y FROM json_each($1)) AS p
		 WHERE notes.id = p.id`,
		[moves, now]
	);
}

/** A note as its database row, times and Trash state included. */
function toRow(note: Note): Record<string, unknown> {
	const row: Record<string, unknown> = { id: note.id };
	for (const column of Object.values(COLUMNS)) row[column] = null;
	for (const [key, value] of changedFields(note)) row[COLUMNS[key]] = value;
	row.created_at = note.createdAt;
	row.updated_at = note.updatedAt;
	row.edited_at = note.editedAt;
	row.deleted_at = note.deletedAt;
	return row;
}

/**
 * Restore: writes each note exactly as given, adding it or replacing the copy
 * here, but only where the given copy is newer (backup.ts's mergeBackup rule).
 * The database checks that itself, so a note edited after the backup was
 * chosen keeps its edit (C-27).
 *
 * One statement, with every note in one JSON parameter: SQLite runs it all or
 * nothing. A transaction from the page wouldn't hold, since the SQL plugin
 * runs each execute on any connection in its pool.
 */
export async function restoreNotes(db: Db, notes: Note[]): Promise<void> {
	if (notes.length === 0) return;
	const rows = notes.map(toRow);
	const columns = Object.keys(rows[0]);
	const values = columns.map((c) => `json_extract(value, '$.${c}')`);
	const updates = columns.filter((c) => c !== 'id').map((c) => `${c} = excluded.${c}`);
	// "WHERE true" lets SQLite tell the upsert's ON from a join's.
	await db.execute(
		`INSERT INTO notes (${columns.join(', ')})
		 SELECT ${values.join(', ')} FROM json_each($1) WHERE true
		 ON CONFLICT (id) DO UPDATE SET ${updates.join(', ')}
		 WHERE excluded.edited_at > notes.edited_at
		    OR (excluded.edited_at = notes.edited_at AND excluded.updated_at > notes.updated_at)`,
		[JSON.stringify(rows)]
	);
}
