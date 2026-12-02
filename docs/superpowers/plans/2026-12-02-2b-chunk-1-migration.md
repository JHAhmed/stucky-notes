# 2B chunk 1: Migration 0003, implementation plan

> Built step by step in-session, one task at a time. Each change gets a test that fails first.

**Goal:** Add, in one migration, the three columns 2B's note features need, so the database and the backup format are settled before anything uses them:

- `title`: a short title for the note's header (chunk 2, O-01).
- `wake_at`: when a note hidden with "Hide until…" comes back (chunk 4, R-09).
- `position`: where the note sits in the Dashboard's "Your order" (chunk 3, L-02).

Nothing new shows in the app yet. Backups carry all three, and backups from 1.0 and 1.1 still restore.

**Spec:** [the Phase 2 roadmap](2026-12-01-phase-2-roadmap.md), 2B chunk 1. Backlog rows O-01, R-09 and L-02 in [docs/backlog.md](../../backlog.md). [audit/DECISIONS.md](../../../audit/DECISIONS.md) was read first: nothing in it constrains these columns. The pattern is [1.1 chunk 2](2026-11-30-1.1-chunk-2-migration.md), migration `0002`.

**Not a ⚠ chunk.** No window code changes, so there's no Win+D run.

**Not in this chunk:**

- Any UI: the title in the header, the window title, the Dashboard's "Your order" sort, "Hide until…". Those are chunks 2, 3 and 4.
- What Duplicate, the Markdown export and search do with a title. That's chunk 2, which decides what the Dashboard shows.
- A limit on a title's length. Chunk 2 caps it in the header's input; the database takes any text.

## Where things stand (checked 2026-12-02)

- **Migrations:** `src-tauri/migrations/0001_create_notes.sql` and `0002_edited_and_hide_completed.sql`, listed in `migrations()` in `src-tauri/src/lib.rs`. The Rust test `every_migration_file_is_listed` fails if a file in the folder isn't listed, in order, with the same SQL.
- **The plugin runs migrations at launch** (`preload`), once each, and records them in `_sqlx_migrations` with a checksum. A migration edited after it has run makes that database refuse to open.
- **Dev runs use `notes-dev.db`** (`DATABASE` in `lib.rs`, matched in `src/lib/db.ts`). This branch's dev build upgrades `notes-dev.db` only. Your real `notes.db` stays at version 2 until the installed app updates to 1.2.
- **`src/lib/notes.ts`:** `Note`, `NoteRow`, `COLUMNS` (field to column), `fromRow`, `toRow`, `EDITS` (the fields whose change moves `edited_at`: `content` and `kind`). `createNote` defaults `hideCompleted` to true. `restoreNotes` writes every column `COLUMNS` lists, so new columns come along once they're in it.
- **`src/lib/backup.ts`:** format 1. `readNote` checks each field, defaults 1.1's two fields when a 1.0 backup lacks them, and drops unknown fields. So a 1.1 app restoring a 1.2 backup ignores the new fields and keeps the notes.
- **Tests:** `notes.test.ts` runs every migration file on an in-memory SQLite (`node:sqlite`), and has a `migration 0002` test that runs 0001, inserts a row, then runs 0002. `backup.test.ts` has a `note()` fixture.
- **Rust doesn't read the notes table.** Only the pages do, through `notes.ts`.
- **Full `Note` objects are built in:** `backup.test.ts`, `dashboard.test.ts`, `note-window.test.ts`, `NotePane.svelte.test.ts`, `NoteRow.svelte.test.ts`, `src/routes/note/[id]/page.svelte.test.ts` and `src/routes/dev/design/+page.svelte`. `bun run check` lists any that miss a field.

## Decisions

Mine, small enough to state rather than ask. Say if you want any of them different.

- **`title TEXT NOT NULL DEFAULT ''`.** An empty title means none, so code checks for `''` and never `null`. Existing notes get `''`.
- **A title change counts as an edit.** `title` joins `content` and `kind` in `EDITS`, so renaming a note moves its edited time and its place in the Dashboard's "Last edited" order, as rewording does.
- **`wake_at INTEGER`, nullable,** in milliseconds since 1970 like the other times. `NULL` means not waiting. It isn't tied to `visible` in the schema: chunk 4 decides how they interact, for example whether "Show all notes" clears it.
- **`position REAL NOT NULL`, smaller first.**
  - Existing notes start at `-edited_at`, so "Your order" begins as today's list, newest edit first.
  - A new note takes `-now`, so it lands at the top.
  - It's a REAL so chunk 3 can drop a note between two others by taking the midpoint, without renumbering the rest. Chunk 3 also handles a gap that gets too small, and breaks ties (two notes edited in the same millisecond get the same start).
  - Moving a note in the list isn't an edit. It moves `updated_at` only, like a drag on the desktop.
- **Backups stay format 1.** All three fields go out with each note. Reading one without them (a 1.0 or 1.1 backup) gives `title: ''`, `wakeAt: null` and `position: -editedAt`, the same start the migration gives. A note whose field has the wrong type is skipped and counted, like any broken note.
- **The file is `0003_title_wake_and_position.sql`,** version 3, described as "title, wake_at and position".
- **Once 0003 has run on `notes-dev.db`, it isn't edited.** If it has to change during the chunk, the dev database has to go back to version 2 first. I'll ask before touching it.

## Architecture

- `src-tauri/migrations/0003_title_wake_and_position.sql`: new.
- `src-tauri/src/lib.rs`: a third `Migration` in `migrations()`.
- `src/lib/notes.ts`:
  - `Note` gains `title: string`, `wakeAt: number | null` and `position: number`.
  - All three are changeable, so they're in `NoteChanges` through `COLUMNS` (`title`, `wake_at`, `position`).
  - `NoteRow` and `fromRow` gain the columns.
  - `EDITS` becomes `['content', 'kind', 'title']`.
  - `createNote` defaults `position` to `-now`.
- `src/lib/backup.ts`: `readNote` checks and defaults the three fields.
- Every full `Note` fixture gains `title: ''`, `wakeAt: null` and `position: 0`.

## Tasks

### Task 1: The migration

**Files:**

- Create: `src-tauri/migrations/0003_title_wake_and_position.sql`
- Modify: `src-tauri/src/lib.rs` (`migrations()`)
- Test: `src/lib/notes.test.ts` (a new `migration 0003` block after `migration 0002`)

- [x] **Write the failing test.** In `notes.test.ts`, after the `migration 0002` block:

```ts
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
```

- [x] **Run it:** `bun run test src/lib/notes.test.ts -t "migration 0003"`. Expected: it fails, because `files[2]` is undefined.
- [x] **Write the migration:**

```sql
-- Version 3 (1.2). Never edit this file once it has run on a real database;
-- add 0004_... instead.

-- A short title for the note's header (2B chunk 2). Empty means none: the
-- header and the window title fall back to the first line.
ALTER TABLE notes ADD COLUMN title TEXT NOT NULL DEFAULT '';

-- "Hide until…" (2B chunk 4): when a hidden note comes back, in milliseconds
-- since 1970. NULL while it isn't waiting.
ALTER TABLE notes ADD COLUMN wake_at INTEGER;

-- Where the note sits in the Dashboard's "Your order" (2B chunk 3). Smaller
-- comes first. A REAL, so a dragged note can go between two others without
-- renumbering the rest. Existing notes start in today's order, newest edit
-- first; the app gives a new note -now, so it lands at the top.
ALTER TABLE notes ADD COLUMN position REAL NOT NULL DEFAULT 0;
UPDATE notes SET position = -edited_at;
```

- [x] **Run the test again.** Expected: it passes. The whole `notes.test.ts` file still passes, since `createTestDb` runs every file and nothing reads the new columns yet.
- [x] **Run the Rust test:** `cargo test --manifest-path src-tauri/Cargo.toml every_migration_file_is_listed`. Expected: it fails with "migrations() and … differ".
- [x] **List the migration** in `migrations()`, after version 2:

```rust
    Migration {
      version: 3,
      description: "title, wake_at and position",
      sql: include_str!("../migrations/0003_title_wake_and_position.sql"),
      kind: MigrationKind::Up,
    },
```

- [x] **Run the Rust test again.** Expected: it passes. Then `cargo fmt --check` and `cargo clippy --all-targets -- -D warnings`.
- [x] **Commit:** "Migration 0003: a title, a wake time and a list position for each note".

### Task 2: The fields in `notes.ts`

**Files:**

- Modify: `src/lib/notes.ts`
- Test: `src/lib/notes.test.ts`
- Fixtures: `src/lib/backup.test.ts`, `dashboard.test.ts`, `note-window.test.ts`, `src/lib/ui/NotePane.svelte.test.ts`, `src/lib/ui/NoteRow.svelte.test.ts`, `src/routes/note/[id]/page.svelte.test.ts`, `src/routes/dev/design/+page.svelte`

**Produces** (what chunks 2–4 use): `Note.title: string`, `Note.wakeAt: number | null` and `Note.position: number`. All three are changeable through `updateNote(db, id, { title, wakeAt, position })`, and only `title` moves `editedAt`.

- [x] **Write the failing tests** in `notes.test.ts`:
  - In "makes a visible, yellow text note on the desktop by default", add `title: '', wakeAt: null, position: -1000` to the `toMatchObject`.
  - In `createNote`:

```ts
it('puts each new note at the top of your order', async () => {
	const first = await createNote(db, {}, 1000);
	const second = await createNote(db, {}, 2000);
	expect(second.position).toBeLessThan(first.position);
});

it('takes a title, a wake time and a position', async () => {
	const note = await createNote(db, { title: 'Groceries', wakeAt: 5000, position: 2.5 });
	expect(note).toMatchObject({ title: 'Groceries', wakeAt: 5000, position: 2.5 });
});
```

- In `updateNote`, extend "moves editedAt when the words or the kind change" with a rename:

```ts
await updateNote(db, note.id, { title: 'Shopping' }, 4000);
expect((await getNote(db, note.id))?.editedAt).toBe(4000);
```

- In `updateNote`, add:

```ts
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
```

- In `restoreNotes`, "overwrites every field of a note it has, times included": add `title: 'Renamed', wakeAt: 7000, position: 4` to `newer`.
- [x] **Run them:** `bun run test src/lib/notes.test.ts`. Expected: they fail, because `title`, `wakeAt` and `position` are undefined on the notes.
- [x] **Change `notes.ts`:**
  - In `Note`, after `hideCompleted`:

```ts
/** A short title for the header. Empty means none. */
title: string;
/** When a note hidden with "Hide until…" comes back. Null while it isn't waiting. */
wakeAt: number | null;
/** Its place in the Dashboard's "Your order": smaller comes first. New notes take -now. */
position: number;
```

- In `NoteRow`, add `title: string; wake_at: number | null; position: number;`.
- In `COLUMNS`, add `title: 'title', wakeAt: 'wake_at', position: 'position'`.
- In `fromRow`, add `title: row.title, wakeAt: row.wake_at, position: row.position`.
- `const EDITS: readonly Field[] = ['content', 'kind', 'title'];`, with its comment saying the fields that count as editing a note are the words, the kind and the title.
- In `createNote`: `const fields = changedFields({ hideCompleted: true, position: -now, ...init });`. Its comment says new notes hide their ticked items (notes from before 1.1 don't) and go to the top of your order.
- [x] **Run them again.** Expected: `notes.test.ts` passes.
- [x] **Fix the fixtures.** Run `bun run check`, and add `title: ''`, `wakeAt: null` and `position: 0` after `hideCompleted` in each full `Note` it reports (the files listed above). Then `bun run check` is clean.
- [x] **Run everything:** `bun run test` and lint. Expected: all pass.
- [x] **Commit:** "Notes have a title, a wake time and a list position; a new title counts as an edit".

### Task 3: Backups

**Files:**

- Modify: `src/lib/backup.ts` (`readNote`)
- Test: `src/lib/backup.test.ts`

- [x] **Write the failing tests** in `backup.test.ts`, under `makeBackup and parseBackup`:
  - In "round-trips every note, the Trash included", give the first note `title: 'Groceries', wakeAt: 5000, position: -3.5`.
  - Add:

```ts
it('reads a 1.1 backup, which has no title, wake time or position', () => {
	const { title, wakeAt, position, ...old } = note({ editedAt: 40, updatedAt: 70 });
	expect([title, wakeAt, position]).toEqual(['', null, 0]);
	const text = JSON.stringify({ app: 'stucky-notes', format: 1, exportedAt: 0, notes: [old] });
	expect(parseBackup(text).notes[0]).toMatchObject({ title: '', wakeAt: null, position: -40 });
});
```

- In "reads a 1.0 backup, which has no editedAt or hideCompleted", also leave out `title`, `wakeAt` and `position`, and expect `position: -70` (its `editedAt` falls back to `updatedAt`, 70).
- In "skips broken notes and counts them", add three broken notes after `id: 'f'`, and `skipped` goes from 9 to 12:

```ts
				{ ...good, id: 'g', title: 5 },
				{ ...good, id: 'h', wakeAt: 'soon' },
				{ ...good, id: 'i', position: null },
```

- [x] **Run them:** `bun run test src/lib/backup.test.ts`. Expected: the round trip fails (`readNote` drops the new fields), and so do the 1.1 and 1.0 reads and the skip count.
- [x] **Change `readNote`:**
  - Add to the `valid` checks, after 1.1's two fields:

```ts
// 1.2's fields; a 1.0 or 1.1 backup has none of them.
(n.title === undefined || typeof n.title === 'string') &&
	(n.wakeAt === undefined || numberOrNull(n.wakeAt)) &&
	(n.position === undefined || isNumber(n.position));
```

- The cast becomes `n as Partial<Note> & Omit<Note, 'editedAt' | 'hideCompleted' | 'title' | 'wakeAt' | 'position'>`.
- Work out `const editedAt = note.editedAt ?? note.updatedAt;` before the `return`, then use `editedAt` in the result and add:

```ts
		title: note.title ?? '',
		wakeAt: note.wakeAt ?? null,
		// Where the migration starts notes: in order of their last edit.
		position: note.position ?? -editedAt,
```

- [x] **Run them again.** Expected: `backup.test.ts` passes.
- [x] **Commit:** "Backups carry a note's title, wake time and position; older backups still restore".

### Task 4: Checks and merge

- [x] `bun run check`, lint, `bun run test`, `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings` and `cargo test`.
- [x] **The dev database.** Start `bun tauri dev`. It upgrades `notes-dev.db` to version 3 at launch. Then, from my shell, which sees the same data folder as a dev app it started, use `node:sqlite` to check:
  - `_sqlx_migrations` lists versions 1, 2 and 3, all with `success` 1.
  - The notes table has `title`, `wake_at` and `position`.
  - Every note has `title = ''`, `wake_at IS NULL` and `position = -edited_at`.
  - The dev notes open as before.
- [x] **A copy of your real database, if you're happy to make one.** Skipped at the owner's call (2026-12-02); the tests and the dev database cover the migration.
  - Quit Stucky Notes from the tray, so nothing is left in its WAL.
  - Copy `notes.db` from `%APPDATA%\studio.wurks.stuckynotes\` to `D:\stucky-copy\`, outside the repo. My shell can't see the real file (memory: the shadow AppData).
  - I run 0003 on the copy with `node:sqlite` and check that the note count is the same and that ordering by `position` matches ordering by `edited_at DESC`.
  - Then you delete the copy, and I don't keep any of its contents.
- [ ] **Merge.** Push, CI green, merge into `1.2` locally with `--no-ff`, push `1.2`. Results go below.

## Results (2026-12-02)

- Commits on `2b-chunk-1-migration`: the migration (e0b3533), then the fields, backups and fixtures (54cfb04).
- **Tasks 2 and 3 went in as one commit.** `readNote` in `backup.ts` builds a whole `Note`, so it stops type-checking as soon as `Note` gains fields. Task 2 alone would have left a commit with a type error and two failing backup tests. The plan should have put `readNote` in task 2.
- Checks: `bun run check` and lint clean; 300 tests in 29 files; `cargo fmt --check`, clippy with `-D warnings` and 35 Rust tests pass. Each new test failed before its change.
- **The dev database:** `bun tauri dev` upgraded `notes-dev.db` at launch. `_sqlx_migrations` lists versions 1 to 3, all successful. All 14 dev notes have `title = ''`, `wake_at IS NULL` and `position = -edited_at`, and ordering by `position` gives the same list as ordering by `edited_at DESC`.
