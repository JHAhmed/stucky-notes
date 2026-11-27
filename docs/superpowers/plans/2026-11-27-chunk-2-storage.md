# Chunk 2: Storage Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Notes live in a SQLite file managed by Tauri's SQL plugin. A small, tested `notes` module creates, reads, updates, trashes, restores and deletes them, and a dev-only `/dev/storage` page proves it works end to end inside the app.

**Architecture:**

- **Schema:** one `notes` table, defined in a migration file `src-tauri/migrations/0001_create_notes.sql`. Rust embeds that file and hands it to the plugin, which runs it once per database at startup.
- **Database file:** the plugin opens `notes.db` at startup ("preload") before any window exists. Each window gets a handle with `Database.get()`, so all windows share one connection pool (see docs/research/multi-window.md §3).
- **The notes module:** every query lives in `src/lib/notes.ts`. Each write is a single SQL statement, because the plugin has no transactions.
- **Tests:** the module takes a small `Db` interface instead of the plugin directly. In the app that's the plugin's `Database`. In tests it's an in-memory database from Node's built-in `node:sqlite`, running the same migration file, so the real SQL is tested without Tauri.

**Tech Stack:** `tauri-plugin-sql` 2.6 (Rust, `sqlite` feature) and `@tauri-apps/plugin-sql` 2.6 (JS), SQLite, Vitest 5 with `node:sqlite` (Node 22).

**Spec:**

- Decisions in [docs/wayfinder/map.md](../../wayfinder/map.md): "Storage schema" (UUIDs, `updated_at`, soft deletes, `kind`, colour, layer mode, physical-pixel geometry plus scale, a home rect with its monitor's rect, single-statement writes), [How note content is written and stored](../../wayfinder/tickets/note-content-format.md), [Closing, hiding, collapsing and deleting a note](../../wayfinder/tickets/note-lifecycle.md), [Behaviour details before the build plan](../../wayfinder/tickets/behaviour-details.md).
- Plugin facts: [docs/research/multi-window.md](../../research/multi-window.md) §3.
- Roadmap: [Phase 1 Roadmap](2026-11-27-phase-1-roadmap.md).

## Global Constraints

- Plugin versions must match on both sides, major and minor: crate `tauri-plugin-sql` 2.6.x and npm `@tauri-apps/plugin-sql` 2.6.x. `tauri build` fails when they differ.
- Connection string everywhere: `sqlite:notes.db`. The file lands in `%APPDATA%\studio.wurks.stuckynotes\`.
- Every write is **one** SQL statement. No `BEGIN`/`COMMIT` across `execute()` calls.
- Never edit a migration after it has run on a real database. Schema changes go in a new numbered file.
- Placeholders are `$1`, `$2`, …, numbered from 1 in the order the values are passed.
- Never call `Database.close()` from a window. It closes the pool for every window.
- Imports from `src/lib` use `#lib/<file>.ts`. Dev-only pages use `$app/env` and `resolve()` from `$app/paths` (SvelteKit 3).
- Rust and Cargo commands run in PowerShell. In the Bash tool, `cargo` is not on PATH.
- Keep code plain. Comments only where something is Tauri-specific or non-obvious.

## Schema

| Column                      | Type                               | Meaning                                                                                             |
| --------------------------- | ---------------------------------- | --------------------------------------------------------------------------------------------------- |
| `id`                        | TEXT, primary key                  | UUID from `crypto.randomUUID()`                                                                     |
| `kind`                      | TEXT, `text` or `checklist`        | Default `text`                                                                                      |
| `content`                   | TEXT                               | The note's text. Checklists use `- [ ] task` / `- [x] done`, sub-tasks indented (parsed in chunk 4) |
| `color`                     | TEXT, one of the six paper colours | Default `yellow`                                                                                    |
| `layer`                     | TEXT, `desktop` or `top`           | Default `desktop`                                                                                   |
| `visible`                   | INTEGER 0/1                        | 0 when hidden with ×                                                                                |
| `x`, `y`, `width`, `height` | INTEGER, nullable                  | Current window rect in physical pixels; null until first placed                                     |
| `scale`                     | REAL, nullable                     | Monitor scale factor the rect was saved at                                                          |
| `home_x`, `home_y`          | INTEGER, nullable                  | Where the user last put the note, for "return home" when a monitor comes back                       |
| `home_monitor`              | TEXT, nullable                     | That monitor's physical rect as `"x,y,width,height"` (monitor names aren't stable)                  |
| `created_at`, `updated_at`  | INTEGER                            | Milliseconds since 1970                                                                             |
| `deleted_at`                | INTEGER, nullable                  | Set while the note is in the Trash                                                                  |

"Delete forever" and "Empty Trash" remove rows for good in Phase 1. Phase 2 sync will need to remember deletions (tombstones); that's a Phase 2 migration.

## File Structure

| File                                                       | Responsibility                                               |
| ---------------------------------------------------------- | ------------------------------------------------------------ |
| `src-tauri/migrations/0001_create_notes.sql` (create)      | The schema                                                   |
| `src/lib/notes.ts` (create)                                | Note types, the `Db` interface, every notes query            |
| `src/lib/notes.test.ts` (create)                           | Tests against an in-memory SQLite running the same migration |
| `src/lib/db.ts` (create)                                   | The app's database handle                                    |
| `src-tauri/Cargo.toml` (modify)                            | Adds the SQL plugin crate                                    |
| `src-tauri/src/lib.rs` (modify)                            | Registers the plugin with the migrations                     |
| `src-tauri/tauri.conf.json` (modify)                       | Preloads `sqlite:notes.db`                                   |
| `src-tauri/capabilities/default.json` (modify)             | Lets the main window read and write                          |
| `src/routes/dev/storage/+page.ts`, `+page.svelte` (create) | Dev-only page to exercise the module in the app              |
| `src/routes/+page.svelte` (modify)                         | Adds a link to the storage page                              |

---

### Task 1: Schema and the notes module, test first

**Files:**

- Create: `src-tauri/migrations/0001_create_notes.sql`, `src/lib/notes.ts`
- Test: `src/lib/notes.test.ts`

**Interfaces:**

- Produces (used by chunks 3, 4, 7, 8):
  - `type NoteKind = 'text' | 'checklist'`
  - `type NoteColor = 'yellow' | 'mint' | 'sky' | 'pink' | 'lilac' | 'peach'`
  - `type NoteLayer = 'desktop' | 'top'`
  - `type Note`, with fields `id`, `kind`, `content`, `color`, `layer`, `visible: boolean`, `x`, `y`, `width`, `height`, `scale`, `homeX`, `homeY`, `homeMonitor`, `createdAt`, `updatedAt`, `deletedAt`
  - `type NoteChanges = Partial<Omit<Note, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>>`
  - `interface Db { select<T>(sql: string, params?: unknown[]): Promise<T>; execute(sql: string, params?: unknown[]): Promise<unknown> }`
  - `createNote(db, init?: NoteChanges, now?: number): Promise<Note>`
  - `getNote(db, id): Promise<Note | null>`
  - `listNotes(db): Promise<Note[]>`: not in the Trash, most recently updated first
  - `listTrash(db): Promise<Note[]>`: most recently trashed first
  - `updateNote(db, id, changes: NoteChanges, now?: number): Promise<void>`
  - `trashNote(db, id, now?)`, `restoreNote(db, id, now?)`, `deleteForever(db, id)`, `emptyTrash(db)`, all `Promise<void>`
  - `now` defaults to `Date.now()`. Tests pass fixed values.

- [ ] **Step 1: Write the failing tests, `src/lib/notes.test.ts`**

```ts
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { readdirSync, readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import {
	createNote,
	deleteForever,
	emptyTrash,
	getNote,
	listNotes,
	listTrash,
	restoreNote,
	trashNote,
	updateNote,
	type Db,
	type NoteColor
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
			deletedAt: null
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

	it('gives every note its own id', async () => {
		const a = await createNote(db);
		const b = await createNote(db);
		expect(a.id).not.toBe(b.id);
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

	it('rejects values the schema does not allow', async () => {
		const note = await createNote(db);
		await expect(updateNote(db, note.id, { color: 'red' as NoteColor })).rejects.toThrow(/CHECK/);
	});
});

describe('listNotes', () => {
	it('lists notes outside the Trash, most recently updated first', async () => {
		const a = await createNote(db, {}, 1000);
		const b = await createNote(db, {}, 2000);
		const c = await createNote(db, {}, 3000);
		await trashNote(db, c.id, 4000);
		await updateNote(db, a.id, { content: 'edited' }, 5000);
		expect((await listNotes(db)).map((n) => n.id)).toEqual([a.id, b.id]);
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
```

- [ ] **Step 2: Run them and watch them fail**

Run: `bun run test`
Expected: FAIL, "Cannot find module './notes'". You may also see an `ExperimentalWarning` about SQLite from Node; it's harmless.

- [ ] **Step 3: Write the schema, `src-tauri/migrations/0001_create_notes.sql`**

```sql
-- Version 1 of the schema. Never edit this file once it has run on a real
-- database; add 0002_... instead.
CREATE TABLE notes (
	id TEXT PRIMARY KEY NOT NULL,
	kind TEXT NOT NULL DEFAULT 'text' CHECK (kind IN ('text', 'checklist')),
	content TEXT NOT NULL DEFAULT '',
	color TEXT NOT NULL DEFAULT 'yellow'
		CHECK (color IN ('yellow', 'mint', 'sky', 'pink', 'lilac', 'peach')),
	layer TEXT NOT NULL DEFAULT 'desktop' CHECK (layer IN ('desktop', 'top')),
	visible INTEGER NOT NULL DEFAULT 1 CHECK (visible IN (0, 1)),

	-- Current window rect in physical pixels, and the monitor scale it was saved at.
	x INTEGER,
	y INTEGER,
	width INTEGER,
	height INTEGER,
	scale REAL,

	-- Where the user last put the note, and that monitor's rect as "x,y,width,height".
	home_x INTEGER,
	home_y INTEGER,
	home_monitor TEXT,

	-- Milliseconds since 1970. deleted_at is set while the note is in the Trash.
	created_at INTEGER NOT NULL,
	updated_at INTEGER NOT NULL,
	deleted_at INTEGER
);
```

- [ ] **Step 4: Write the module, `src/lib/notes.ts`**

```ts
export type NoteKind = 'text' | 'checklist';
export type NoteColor = 'yellow' | 'mint' | 'sky' | 'pink' | 'lilac' | 'peach';
export type NoteLayer = 'desktop' | 'top';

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

export async function createNote(db: Db, init: NoteChanges = {}, now = Date.now()): Promise<Note> {
	const id = crypto.randomUUID();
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

/** Only notes already in the Trash can be deleted for good. */
export async function deleteForever(db: Db, id: string): Promise<void> {
	await db.execute('DELETE FROM notes WHERE id = $1 AND deleted_at IS NOT NULL', [id]);
}

export async function emptyTrash(db: Db): Promise<void> {
	await db.execute('DELETE FROM notes WHERE deleted_at IS NOT NULL');
}
```

- [ ] **Step 5: Run the tests and see them pass**

Run: `bun run test`
Expected: 14 tests pass in total (11 new plus the 3 theme tests).

- [ ] **Step 6: Check types and lint**

Run: `bun run check && bun run lint`
Expected: 0 errors.

- [ ] **Step 7: Commit**

```bash
git add src-tauri/migrations src/lib/notes.ts src/lib/notes.test.ts
git commit -m "Add the notes schema and a tested notes module"
```

---

### Task 2: Wire the SQL plugin into Tauri

**Files:**

- Modify: `src-tauri/Cargo.toml`, `src-tauri/src/lib.rs`, `src-tauri/tauri.conf.json`, `src-tauri/capabilities/default.json`, `package.json`
- Create: `src/lib/db.ts`

**Interfaces:**

- Consumes: `Db` from Task 1, and the migration file.
- Produces: `db` from `#lib/db.ts`, the app's handle to `sqlite:notes.db`. Every window imports it.

A Tauri plugin has two halves: a Rust crate that does the work, and an npm package that calls it from the webview. Capabilities decide which windows may call which plugin commands.

- [ ] **Step 1: Add both halves of the plugin**

Add to `[dependencies]` in `src-tauri/Cargo.toml`:

```toml
tauri-plugin-sql = { version = "2.6", features = ["sqlite"] }
```

The `sqlite` feature compiles in SQLite support. Without it the plugin supports no database at all.

Run: `bun add @tauri-apps/plugin-sql@~2.6.0`

- [ ] **Step 2: Register the plugin with the migration, `src-tauri/src/lib.rs`**

```rust
use tauri_plugin_sql::{Migration, MigrationKind};

// Schema versions, applied in order. The plugin records which versions a
// database has had, so each runs once. include_str! copies the SQL file into
// the app at compile time.
fn migrations() -> Vec<Migration> {
  vec![Migration {
    version: 1,
    description: "create notes",
    sql: include_str!("../migrations/0001_create_notes.sql"),
    kind: MigrationKind::Up,
  }]
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .plugin(
      tauri_plugin_sql::Builder::new()
        .add_migrations("sqlite:notes.db", migrations())
        .build(),
    )
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("error while building tauri application");
}
```

- [ ] **Step 3: Preload the database, `src-tauri/tauri.conf.json`**

Add a top-level `plugins` key next to `app` and `bundle`:

```json
"plugins": {
	"sql": {
		"preload": ["sqlite:notes.db"]
	}
}
```

Preloading makes the plugin open the file and run the migrations when the app starts, before any window loads. Windows then use `Database.get()`. Calling `Database.load()` instead would rebuild the shared connection pool each time.

- [ ] **Step 4: Let the main window use it, `src-tauri/capabilities/default.json`**

```json
{
	"$schema": "../gen/schemas/desktop-schema.json",
	"identifier": "default",
	"description": "Permissions for the main window",
	"windows": ["main"],
	"permissions": ["core:default", "sql:default", "sql:allow-execute"]
}
```

`sql:default` allows load, select and close. Writes need `sql:allow-execute` on top, otherwise every `execute()` is refused.

- [ ] **Step 5: The app's database handle, `src/lib/db.ts`**

```ts
import Database from '@tauri-apps/plugin-sql';
import type { Db } from './notes';

// Rust opens notes.db at startup and runs the migrations (the "preload" in
// tauri.conf.json); get() just points at that shared connection.
// Never call db.close(): it would close the database for every window.
export const db: Db = Database.get('sqlite:notes.db');
```

The `: Db` annotation makes TypeScript prove the plugin's `Database` fits the interface the notes module expects.

- [ ] **Step 6: Compile the Rust side**

Run (PowerShell): `cd src-tauri; cargo check; cd ..`
Expected: `Finished` with no errors. The first run downloads and compiles sqlx and SQLite, which takes a few minutes.

Run: `bun run check && bun run lint && bun run test`
Expected: all pass.

- [ ] **Step 7: Commit**

```bash
git add src-tauri/Cargo.toml src-tauri/Cargo.lock src-tauri/src/lib.rs src-tauri/tauri.conf.json src-tauri/capabilities/default.json package.json bun.lock src/lib/db.ts
git commit -m "Wire tauri-plugin-sql: preload notes.db, run migrations, allow writes"
```

---

### Task 3: A dev page that uses it for real

**Files:**

- Create: `src/routes/dev/storage/+page.ts`, `src/routes/dev/storage/+page.svelte`
- Modify: `src/routes/+page.svelte`

**Interfaces:**

- Consumes: `db` from `#lib/db.ts`, and every function and the `Note` type from `#lib/notes.ts`.
- Produces: a dev-only page for poking at storage. Removed or kept as a dev tool at the end of Phase 1.

- [ ] **Step 1: Keep it out of release builds, `src/routes/dev/storage/+page.ts`**

```ts
import { dev } from '$app/env';
import { error } from '@sveltejs/kit';

// A storage playground for development only.
export function load() {
	if (!dev) error(404, 'Not found');
}
```

- [ ] **Step 2: Write `src/routes/dev/storage/+page.svelte`**

```svelte
<script lang="ts">
	import { onMount } from 'svelte';
	import { db } from '#lib/db.ts';
	import {
		createNote,
		deleteForever,
		emptyTrash,
		listNotes,
		listTrash,
		restoreNote,
		trashNote,
		updateNote,
		type Note
	} from '#lib/notes.ts';
	import PlusIcon from '~icons/mage/plus';
	import EyeIcon from '~icons/mage/eye';
	import EyeOffIcon from '~icons/mage/eye-off';
	import TrashIcon from '~icons/mage/trash';
	import Trash2Icon from '~icons/mage/trash-2';
	import ReloadReverseIcon from '~icons/mage/reload-reverse';

	let notes: Note[] = $state([]);
	let trash: Note[] = $state([]);
	let problem = $state('');

	// Run an optional action, then re-read both lists. Errors show on the page.
	async function run(action?: () => Promise<unknown>) {
		try {
			await action?.();
			notes = await listNotes(db);
			trash = await listTrash(db);
			problem = '';
		} catch (e) {
			problem = String(e);
		}
	}

	onMount(() => {
		void run();
	});

	const time = (ms: number) => new Date(ms).toLocaleTimeString();
	const iconButton = 'grid size-7 place-items-center rounded-sm hover:bg-fill';
</script>

<main class="mx-auto max-w-2xl space-y-6 p-6">
	<header class="flex items-center justify-between">
		<h1 class="type-title">Storage</h1>
		<button
			class="flex h-8 items-center gap-1.5 rounded-md border border-accent-edge bg-linear-to-b from-accent to-accent-bottom px-3 type-button text-on-accent shadow-primary"
			onclick={() =>
				void run(() => createNote(db, { content: `Made at ${new Date().toLocaleTimeString()}` }))}
		>
			<PlusIcon class="size-4" /> New note
		</button>
	</header>

	{#if problem}
		<p class="type-body text-danger">{problem}</p>
	{/if}

	<section class="rounded-lg bg-surface px-5 py-3 shadow-card">
		<h2 class="py-2 type-label text-ink-muted">Notes ({notes.length})</h2>
		<ul>
			{#each notes as note (note.id)}
				<li class="flex h-11 items-center gap-3 border-t border-hairline">
					<span class="size-3 rounded-xs" style:background="var(--paper-{note.color})"></span>
					<span class={['flex-1 truncate type-body', !note.visible && 'opacity-45']}>
						{note.content || 'Empty note'}
					</span>
					<span class="type-caption text-ink-subtle tabular-nums">{time(note.updatedAt)}</span>
					<button
						class={[iconButton, 'text-ink-subtle']}
						aria-label={note.visible ? 'Hide' : 'Show'}
						onclick={() => void run(() => updateNote(db, note.id, { visible: !note.visible }))}
					>
						{#if note.visible}<EyeIcon class="size-4" />{:else}<EyeOffIcon class="size-4" />{/if}
					</button>
					<button
						class={[iconButton, 'text-ink-subtle']}
						aria-label="Move to Trash"
						onclick={() => void run(() => trashNote(db, note.id))}
					>
						<TrashIcon class="size-4" />
					</button>
				</li>
			{:else}
				<li class="border-t border-hairline py-3 type-body text-ink-muted">No notes yet.</li>
			{/each}
		</ul>
	</section>

	<section class="rounded-lg bg-surface px-5 py-3 shadow-card">
		<div class="flex items-center justify-between py-2">
			<h2 class="type-label text-ink-muted">Trash ({trash.length})</h2>
			<button
				class="h-8 rounded-md border border-hairline-strong bg-linear-to-b from-raised-top to-raised-bottom px-3 type-button text-danger shadow-raised disabled:opacity-50"
				disabled={trash.length === 0}
				onclick={() => void run(() => emptyTrash(db))}
			>
				Empty Trash
			</button>
		</div>
		<ul>
			{#each trash as note (note.id)}
				<li class="flex h-11 items-center gap-3 border-t border-hairline">
					<span class="size-3 rounded-xs" style:background="var(--paper-{note.color})"></span>
					<span class="flex-1 truncate type-body">{note.content || 'Empty note'}</span>
					<button
						class={[iconButton, 'text-ink-subtle']}
						aria-label="Restore"
						onclick={() => void run(() => restoreNote(db, note.id))}
					>
						<ReloadReverseIcon class="size-4" />
					</button>
					<button
						class={[iconButton, 'text-danger']}
						aria-label="Delete forever"
						onclick={() => void run(() => deleteForever(db, note.id))}
					>
						<Trash2Icon class="size-4" />
					</button>
				</li>
			{/each}
		</ul>
	</section>
</main>
```

This is a developer tool, so "Empty Trash" deletes without the confirmation dialog the real Dashboard will have (DESIGN.md, chunk 7).

- [ ] **Step 3: Link it from `src/routes/+page.svelte`**

Replace the `{#if dev}` block with:

```svelte
{#if dev}
	<nav class="flex justify-center gap-4 type-body">
		<a class="text-accent-ink underline underline-offset-2" href={resolve('/dev/design')}>
			Design tokens
		</a>
		<a class="text-accent-ink underline underline-offset-2" href={resolve('/dev/storage')}>
			Storage
		</a>
	</nav>
{/if}
```

- [ ] **Step 4: Run the automated checks**

Run: `npx @sveltejs/mcp svelte-autofixer "./src/routes/dev/storage/+page.svelte"`, then the same for `./src/routes/+page.svelte`
Expected: no issues.

Run: `bun run check && bun run lint && bun run test && bun run build`
Expected: all pass.

- [ ] **Step 5: Check it in the app**

The page only works inside Tauri. In a plain browser there is no plugin to talk to, so it shows an error.

Run: `bun tauri dev`, then click "Storage".

- [ ] "New note" three times: three rows appear, newest first
- [ ] Hide one: its row dims and the icon becomes the crossed-out eye. Show brings it back
- [ ] Trash one: it moves to the Trash list. Restore puts it back. Trash it again and "Delete forever" removes it
- [ ] Trash two, then "Empty Trash": both are gone
- [ ] Close the app and run `bun tauri dev` again: the notes are still there, with no error. The migration ran once and didn't try to run again
- [ ] The file exists. Run (PowerShell): `Get-Item "$env:APPDATA\studio.wurks.stuckynotes\notes.db"`

- [ ] **Step 6: Commit**

```bash
git add src/routes/dev/storage src/routes/+page.svelte
git commit -m "Add the dev-only /dev/storage page"
```
