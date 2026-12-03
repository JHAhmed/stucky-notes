import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { readdirSync, readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import {
	createNote,
	deleteForever,
	emptyTrash,
	getNote,
	layerAction,
	listEverything,
	listNotes,
	listTrash,
	restoreNote,
	showAllNotes,
	trashNote,
	updateNote,
	restoreNotes,
	setPlaces,
	setPositions,
	wakeDueNotes,
	type Db,
	type NoteColor,
	type NoteKind
} from './notes';

const migrations = new URL('../../src-tauri/migrations/', import.meta.url);

// A real SQLite database in memory, set up by the app's own migrations and
// wrapped in the same Db interface the Tauri plugin provides.
// node:sqlite binds $1, $2... by name, so the values go in as { 1: ..., 2: ... }.
function createTestDb(): Db {
	const sqlite = new DatabaseSync(':memory:');
	for (const file of readdirSync(migrations).sort()) {
		sqlite.exec(readFileSync(new URL(file, migrations), 'utf8'));
	}
	const named = (params: unknown[] = []) =>
		Object.fromEntries(params.map((value, i) => [String(i + 1), value as SQLInputValue]));
	return {
		select: <T>(sql: string, params?: unknown[]) =>
			Promise.resolve(sqlite.prepare(sql).all(named(params)) as T),
		execute: (sql: string, params?: unknown[]) =>
			Promise.resolve(sqlite.prepare(sql).run(named(params)))
	};
}

let db: Db;

beforeEach(() => {
	db = createTestDb();
});

describe('createNote', () => {
	it('makes a visible, yellow text note on the desktop by default', async () => {
		const note = await createNote(db, {}, 1000);
		expect(note).toMatchObject({
			kind: 'text',
			content: '',
			color: 'yellow',
			layer: 'desktop',
			visible: true,
			x: null,
			homeMonitor: null,
			createdAt: 1000,
			updatedAt: 1000,
			editedAt: 1000,
			deletedAt: null,
			hideCompleted: true,
			title: '',
			wakeAt: null,
			position: -1000
		});
		expect(note.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
	});

	it('takes initial values', async () => {
		const note = await createNote(db, {
			kind: 'checklist',
			color: 'mint',
			x: 10,
			y: 20,
			width: 260,
			height: 260,
			scale: 1.5
		});
		expect(note).toMatchObject({
			kind: 'checklist',
			color: 'mint',
			x: 10,
			y: 20,
			width: 260,
			height: 260,
			scale: 1.5
		});
	});

	it('lets a caller keep ticked items showing', async () => {
		const note = await createNote(db, { hideCompleted: false });
		expect(note.hideCompleted).toBe(false);
	});

	it('gives every note its own id', async () => {
		const a = await createNote(db);
		const b = await createNote(db);
		expect(a.id).not.toBe(b.id);
	});

	it('puts each new note at the top of your order', async () => {
		const first = await createNote(db, {}, 1000);
		const second = await createNote(db, {}, 2000);
		expect(second.position).toBeLessThan(first.position);
	});

	it('takes a title, a wake time and a position', async () => {
		const note = await createNote(db, { title: 'Groceries', wakeAt: 5000, position: 2.5 });
		expect(note).toMatchObject({ title: 'Groceries', wakeAt: 5000, position: 2.5 });
	});
});

describe('getNote', () => {
	it('returns null for an unknown id', async () => {
		expect(await getNote(db, 'nope')).toBeNull();
	});
});

describe('updateNote', () => {
	it('changes only the given fields and bumps updatedAt', async () => {
		const note = await createNote(db, { content: 'milk' }, 1000);
		await updateNote(db, note.id, { color: 'sky', visible: false }, 2000);
		expect(await getNote(db, note.id)).toMatchObject({
			content: 'milk',
			color: 'sky',
			visible: false,
			createdAt: 1000,
			updatedAt: 2000
		});
	});

	it('ignores undefined and unknown fields', async () => {
		const note = await createNote(db, { content: 'milk' }, 1000);
		const changes = { content: undefined, ...({ id: 'other' } as object) };
		await updateNote(db, note.id, changes, 2000);
		expect(await getNote(db, note.id)).toMatchObject({
			id: note.id,
			content: 'milk',
			updatedAt: 1000
		});
	});

	it('ignores names every object inherits, such as toString (N-06)', async () => {
		const note = await createNote(db, { content: 'milk' }, 1000);
		const changes = { toString: 'x', constructor: 'y' } as object;
		await expect(updateNote(db, note.id, changes, 2000)).resolves.toBeUndefined();
		expect(await getNote(db, note.id)).toMatchObject({ content: 'milk', updatedAt: 1000 });
	});

	it('moves editedAt when the words or the kind change', async () => {
		const note = await createNote(db, { content: 'milk' }, 1000);
		await updateNote(db, note.id, { content: 'oat milk' }, 2000);
		expect(await getNote(db, note.id)).toMatchObject({ editedAt: 2000, updatedAt: 2000 });
		await updateNote(db, note.id, { kind: 'checklist' }, 3000);
		expect((await getNote(db, note.id))?.editedAt).toBe(3000);
		await updateNote(db, note.id, { title: 'Shopping' }, 4000);
		expect((await getNote(db, note.id))?.editedAt).toBe(4000);
	});

	it('leaves editedAt alone for a new wake time or place in the list', async () => {
		const note = await createNote(db, { content: 'milk' }, 1000);
		await updateNote(db, note.id, { wakeAt: 9000, position: -0.5 }, 2000);
		expect(await getNote(db, note.id)).toMatchObject({
			wakeAt: 9000,
			position: -0.5,
			editedAt: 1000,
			updatedAt: 2000
		});
	});

	it('leaves editedAt alone for a drag, a hide, a recolour or the same words', async () => {
		const note = await createNote(db, { content: 'milk' }, 1000);
		await updateNote(db, note.id, { x: 5, y: 6, homeX: 5, homeY: 6 }, 2000);
		await updateNote(db, note.id, { color: 'sky', layer: 'top', hideCompleted: false }, 3000);
		// × writes the content it holds along with the hide.
		await updateNote(db, note.id, { visible: false, content: 'milk' }, 4000);
		expect(await getNote(db, note.id)).toMatchObject({ editedAt: 1000, updatedAt: 4000 });
	});

	it('rejects values the schema does not allow', async () => {
		const note = await createNote(db);
		await expect(updateNote(db, note.id, { color: 'red' as NoteColor })).rejects.toThrow(/CHECK/);
	});
});

describe('listNotes', () => {
	it('lists notes outside the Trash, most recently edited first', async () => {
		const a = await createNote(db, {}, 1000);
		const b = await createNote(db, {}, 2000);
		const c = await createNote(db, {}, 3000);
		await trashNote(db, c.id, 4000);
		await updateNote(db, a.id, { content: 'edited' }, 5000);
		expect((await listNotes(db)).map((n) => n.id)).toEqual([a.id, b.id]);
	});

	it('doesn’t reorder when a note is only moved or hidden', async () => {
		const a = await createNote(db, {}, 1000);
		const b = await createNote(db, {}, 2000);
		await updateNote(db, a.id, { x: 40, visible: false }, 3000);
		expect((await listNotes(db)).map((n) => n.id)).toEqual([b.id, a.id]);
	});
});

describe('migration 0002', () => {
	it('gives notes from 1.0 their updated time as edited, and keeps ticked items showing', () => {
		const sqlite = new DatabaseSync(':memory:');
		const files = readdirSync(migrations).sort();
		sqlite.exec(readFileSync(new URL(files[0], migrations), 'utf8'));
		sqlite.exec("INSERT INTO notes (id, created_at, updated_at) VALUES ('old', 1000, 5000)");
		sqlite.exec(readFileSync(new URL(files[1], migrations), 'utf8'));
		expect(sqlite.prepare('SELECT edited_at, hide_completed FROM notes').get()).toEqual({
			edited_at: 5000,
			hide_completed: 0
		});
	});
});

describe('migration 0003', () => {
	it('gives notes from 1.1 no title, no wake time, and today’s order', () => {
		const sqlite = new DatabaseSync(':memory:');
		const files = readdirSync(migrations).sort();
		for (const file of files.slice(0, 2)) {
			sqlite.exec(readFileSync(new URL(file, migrations), 'utf8'));
		}
		sqlite.exec(
			"INSERT INTO notes (id, created_at, updated_at, edited_at) VALUES ('old', 1000, 9000, 2000), ('new', 1000, 3000, 3000)"
		);
		sqlite.exec(readFileSync(new URL(files[2], migrations), 'utf8'));
		expect(
			sqlite.prepare('SELECT id, title, wake_at, position FROM notes ORDER BY position').all()
		).toEqual([
			{ id: 'new', title: '', wake_at: null, position: -3000 },
			{ id: 'old', title: '', wake_at: null, position: -2000 }
		]);
	});
});

describe('the Trash', () => {
	it('moves a note to the Trash and back', async () => {
		const note = await createNote(db, {}, 1000);
		await trashNote(db, note.id, 2000);
		expect(await listTrash(db)).toMatchObject([{ id: note.id, deletedAt: 2000 }]);
		expect(await listNotes(db)).toEqual([]);

		await restoreNote(db, note.id, 3000);
		expect(await listTrash(db)).toEqual([]);
		expect(await getNote(db, note.id)).toMatchObject({ deletedAt: null, updatedAt: 3000 });
	});

	it('deletes forever only from the Trash', async () => {
		const note = await createNote(db);
		await deleteForever(db, note.id);
		expect(await getNote(db, note.id)).not.toBeNull();

		await trashNote(db, note.id);
		await deleteForever(db, note.id);
		expect(await getNote(db, note.id)).toBeNull();
	});

	it('empties the Trash and leaves other notes alone', async () => {
		const kept = await createNote(db);
		const gone = await createNote(db);
		await trashNote(db, gone.id);
		await emptyTrash(db);
		expect(await getNote(db, gone.id)).toBeNull();
		expect(await getNote(db, kept.id)).not.toBeNull();
	});
});

describe('createNote with an id', () => {
	it('uses the id it is given', async () => {
		const note = await createNote(db, {}, 1000, 'chosen-id');
		expect(note.id).toBe('chosen-id');
		expect(await getNote(db, 'chosen-id')).not.toBeNull();
	});
});

describe('showAllNotes', () => {
	it('shows hidden notes but leaves the Trash alone', async () => {
		const hidden = await createNote(db, { visible: false });
		const trashed = await createNote(db, { visible: false });
		await trashNote(db, trashed.id);

		await showAllNotes(db, 5000);

		expect((await getNote(db, hidden.id))?.visible).toBe(true);
		expect((await getNote(db, hidden.id))?.updatedAt).toBe(5000);
		expect((await getNote(db, trashed.id))?.visible).toBe(false);
	});
});

describe('restoreNotes', () => {
	it('adds a note it doesn’t have, keeping every field', async () => {
		const original = await createNote(db, { content: 'Hi', color: 'mint', x: 10 }, 1000);
		const fresh = createTestDb();
		await restoreNotes(fresh, [{ ...original, updatedAt: 4000 }]);
		expect(await getNote(fresh, original.id)).toEqual({ ...original, updatedAt: 4000 });
	});

	it('overwrites every field of a note it has, times included', async () => {
		const note = await createNote(db, { content: 'Old', scale: 1.5 }, 1000);
		const newer = {
			...note,
			content: 'New',
			layer: 'top' as const,
			visible: false,
			hideCompleted: false,
			title: 'Renamed',
			wakeAt: 7000,
			position: 4,
			editedAt: 3000,
			updatedAt: 3000
		};
		await restoreNotes(db, [newer]);
		expect(await getNote(db, note.id)).toEqual(newer);
	});

	it('carries the Trash state across, both ways', async () => {
		const note = await createNote(db, {}, 1000);
		await restoreNotes(db, [{ ...note, deletedAt: 2000, updatedAt: 2000 }]);
		expect(await listTrash(db)).toHaveLength(1);
		await restoreNotes(db, [{ ...note, deletedAt: null, updatedAt: 3000 }]);
		expect(await listTrash(db)).toHaveLength(0);
		expect(await listNotes(db)).toHaveLength(1);
	});

	// C-27: the backup was chosen, then you edited the note before confirming.
	it('never replaces a note edited after the backup’s copy', async () => {
		const note = await createNote(db, { content: 'Theirs' }, 1000);
		await updateNote(db, note.id, { content: 'Mine' }, 5000);
		await restoreNotes(db, [
			{ ...note, content: 'Theirs, moved', editedAt: 3000, updatedAt: 6000 }
		]);
		expect(await getNote(db, note.id)).toMatchObject({ content: 'Mine', editedAt: 5000 });
	});

	it('breaks a tie on edits by any later change, and keeps its own copy on a full tie', async () => {
		const note = await createNote(db, { content: 'Here' }, 1000);
		await restoreNotes(db, [{ ...note, content: 'Same time', updatedAt: 1000 }]);
		expect((await getNote(db, note.id))?.content).toBe('Here');
		await restoreNotes(db, [{ ...note, visible: false, updatedAt: 2000 }]);
		expect((await getNote(db, note.id))?.visible).toBe(false);
	});

	it('writes nothing at all when one note can’t be written', async () => {
		const kept = await createNote(db, { content: 'Kept' }, 1000);
		const fresh = await createNote(createTestDb(), { content: 'New' }, 1000);
		const bad = { ...fresh, id: 'bad', kind: 'poem' as NoteKind };
		const replace = { ...kept, content: 'Replaced', editedAt: 2000, updatedAt: 2000 };
		await expect(restoreNotes(db, [fresh, replace, bad])).rejects.toThrow();
		expect(await listNotes(db)).toEqual([kept]);
	});

	it('takes a backup of any size in one go', async () => {
		const source = createTestDb();
		const notes = await Promise.all(
			Array.from({ length: 3000 }, (_, i) => createNote(source, { content: `#${i}` }, i))
		);
		await restoreNotes(db, notes);
		expect(await listNotes(db)).toHaveLength(3000);
	});
});

// D-34: the layer button names what a click does, in the note and the Dashboard.
describe('setPositions', () => {
	it('saves each position in one go, moving updatedAt but not editedAt', async () => {
		const a = await createNote(db, { content: 'A' }, 1000);
		const b = await createNote(db, { content: 'B' }, 2000);
		const c = await createNote(db, { content: 'C' }, 3000);
		await setPositions(
			db,
			new Map([
				[a.id, 5],
				[b.id, -1]
			]),
			9000
		);
		expect(await getNote(db, a.id)).toEqual({ ...a, position: 5, updatedAt: 9000 });
		expect(await getNote(db, b.id)).toEqual({ ...b, position: -1, updatedAt: 9000 });
		expect(await getNote(db, c.id)).toEqual(c);
	});

	it('does nothing with no positions', async () => {
		const a = await createNote(db, { content: 'A' }, 1000);
		await setPositions(db, new Map(), 9000);
		expect(await getNote(db, a.id)).toEqual(a);
	});
});

// R-11: Tidy saves where each note goes as its place and its home.
describe('setPlaces', () => {
	it('saves each place as position and home in one go, moving updatedAt only', async () => {
		const a = await createNote(db, { content: 'A', x: 10, y: 20, homeX: 10, homeY: 20 }, 1000);
		const b = await createNote(db, { content: 'B' }, 2000);
		const c = await createNote(db, { content: 'C', x: 5, y: 5 }, 3000);
		await setPlaces(
			db,
			new Map([
				[a.id, { x: 1644, y: 0 }],
				[b.id, { x: -276, y: 268 }]
			]),
			9000
		);
		const place = { updatedAt: 9000 };
		expect(await getNote(db, a.id)).toEqual({
			...a,
			...place,
			x: 1644,
			y: 0,
			homeX: 1644,
			homeY: 0
		});
		expect(await getNote(db, b.id)).toEqual({
			...b,
			...place,
			x: -276,
			y: 268,
			homeX: -276,
			homeY: 268
		});
		expect(await getNote(db, c.id)).toEqual(c);
	});
});

// R-09: "Hide until…". Showing a note, any way, cancels its wait.
describe('waiting notes', () => {
	it('cancels the wait when a note is shown', async () => {
		const note = await createNote(db, { visible: false, wakeAt: 5000 });
		await updateNote(db, note.id, { visible: true });
		expect((await getNote(db, note.id))?.wakeAt).toBeNull();
	});

	it('saves a wait given with the hide, and keeps it through other changes', async () => {
		const note = await createNote(db);
		await updateNote(db, note.id, { visible: false, wakeAt: 5000 });
		await updateNote(db, note.id, { color: 'mint' });
		expect(await getNote(db, note.id)).toMatchObject({ visible: false, wakeAt: 5000 });
	});

	it('cancels the wait for Show all notes, and for the Trash', async () => {
		const shown = await createNote(db, { visible: false, wakeAt: 5000 });
		const trashed = await createNote(db, { visible: false, wakeAt: 5000 });
		await trashNote(db, trashed.id);
		await showAllNotes(db);
		expect((await getNote(db, shown.id))?.wakeAt).toBeNull();
		expect((await getNote(db, trashed.id))?.wakeAt).toBeNull();
	});

	it('wakes every hidden note that is due, outside the Trash, and says which', async () => {
		const early = await createNote(db, { visible: false, wakeAt: 4000 });
		const onTime = await createNote(db, { visible: false, wakeAt: 5000 });
		const later = await createNote(db, { visible: false, wakeAt: 6000 });
		const trashed = await createNote(db, { visible: false });
		await trashNote(db, trashed.id);
		await updateNote(db, trashed.id, { wakeAt: 3000 });
		const visible = await createNote(db, { wakeAt: 3000 });

		const woken = await wakeDueNotes(db, 5000);

		expect(woken.toSorted()).toEqual([early.id, onTime.id].toSorted());
		for (const id of woken) {
			expect(await getNote(db, id)).toMatchObject({
				visible: true,
				wakeAt: null,
				updatedAt: 5000
			});
		}
		expect(await getNote(db, later.id)).toEqual(later);
		expect((await getNote(db, trashed.id))?.visible).toBe(false);
		expect((await getNote(db, visible.id))?.wakeAt).toBe(3000);
	});

	it('wakes nothing when nothing is due', async () => {
		await createNote(db, { visible: false, wakeAt: 6000 });
		expect(await wakeDueNotes(db, 5000)).toEqual([]);
	});
});

describe('layerAction', () => {
	it('offers to keep a note on top when it sits on the desktop', () => {
		expect(layerAction('desktop')).toBe('Keep on top');
	});

	it('offers to put a note back on the desktop when it is on top', () => {
		expect(layerAction('top')).toBe('Put on the desktop');
	});
});

describe('listEverything', () => {
	it('gives the notes, then the Trash', async () => {
		const kept = await createNote(db, {}, 1000);
		const trashed = await createNote(db, {}, 2000);
		await trashNote(db, trashed.id, 3000);
		const ids = (await listEverything(db)).map((note) => note.id);
		expect(ids).toEqual([kept.id, trashed.id]);
	});
});
