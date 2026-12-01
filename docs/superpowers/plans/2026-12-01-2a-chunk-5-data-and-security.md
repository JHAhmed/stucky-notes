# 2A chunk 5: data and security, implementation plan

> Built step by step in-session, one task at a time. Each fix gets a test that fails first, where the code can be tested.

**Goal:** Restore can't overwrite a note you edited while its confirm dialog was open, and it writes all or nothing. Open notes move to their restored places. Every window gets a Content Security Policy, so an injected script couldn't load or run anything from outside the app. Two leftovers from the audit go.

**Spec:** [the Phase 2 roadmap](2026-12-01-phase-2-roadmap.md), 2A chunk 5. Backlog rows C-27, N-01, N-06, and the CSP half of P-15 (audit C-22).

**⚠ Now a note-window chunk.** The roadmap didn't mark it, but C-27's last part moves open note windows after a restore. So the Win+D checklist runs after it: steps 1 and 5–8 of [audit 03's list](../../../audit/03-qol-polish-and-roadmap.md#wind-regression-checklist), and the Win+D-twice sequence. The roadmap row gets the ⚠.

**Not in this chunk:**

- Moving the SQL behind Rust commands, the other half of P-15. That's 2E (1.4).
- Restoring settings. Backups hold notes only.

## Where things stand (checked 2026-12-01)

- **C-27, restore** (`src/lib/ui/BackupSettings.svelte`):
  - `chooseBackup` reads the file, merges it against the notes as they are now (`mergeBackup` in `src/lib/backup.ts`), and keeps the result in `pending` while the confirm dialog is open.
  - `restore()` then writes `pending.write` as it was computed. If you edited a note in between, the backup's older copy, "newer" when the file was chosen, overwrites your edit.
  - It writes one `upsertNote` per note (`src/lib/notes.ts:239`). A failure halfway leaves a partial restore.
  - A transaction from the page won't work: tauri-plugin-sql runs each `execute` on a pool of connections, so a `BEGIN` and the statements after it can land on different ones.
  - Restored notes that are already open reload their text, layer and kind (`reload()` in the note page), but not their position or size. They move at the next launch, unless the window saves its old place first.
- **CSP:** `tauri.conf.json` has `"csp": null`. Every window can run any script and load anything. The audit found no injection, since note text is rendered as text and links are limited to http(s). But every window can also run raw SQL, so an injection would own the database.
  - What the pages need: their own scripts, one inline script in `src/app.html` (the theme, before first paint), SvelteKit's inline start-up script, inline `style` attributes (Svelte sets some, and `app.html` has one), the fonts bundled through Fontsource, and Tauri's IPC.
  - Tauri adds hashes for the inline scripts to `script-src` by itself. If it also adds them to `style-src`, browsers ignore `'unsafe-inline'` there and the style attributes break.
- **N-01:** `noteBlur` in `src/lib/settings.ts` is defined, defaulted and parsed, and nothing reads it.
- **N-06:** `changedFields` in `src/lib/notes.ts` filters with `key in COLUMNS`, which also accepts `toString` and other inherited keys. Typed callers never pass one, but it's the wrong check.
- **Tests:** `src/lib/notes.test.ts` runs the real migrations in an in-memory `node:sqlite` database, so SQL can be tested as it runs. `backup.test.ts` covers parse and merge. The note page has the Chromium harness from chunk 3.

## Decisions

Mine, small enough to state rather than ask:

- **Restore writes in one SQL statement.** `restoreNotes(db, notes)` sends every note as one JSON parameter: `INSERT INTO notes (…) SELECT … FROM json_each($1) WHERE true ON CONFLICT (id) DO UPDATE SET … WHERE …`. SQLite runs a statement all or nothing, so no transaction is needed and the pool doesn't matter. One parameter means no limit on how many notes a backup holds. (`WHERE true` is SQLite's rule for an upsert from a `SELECT`.)
- **The database also checks "newer wins" itself.** The `DO UPDATE … WHERE` only replaces a note when the backup's copy was edited later (or edited at the same time and changed later), the same rule as `mergeBackup`. So an edit made after the file was chosen can never be overwritten, however the timing falls.
- **The merge is computed again on confirm**, so the counts in the result line are true. The dialog keeps the parsed notes instead of the merge. If the new merge has nothing left to write, it says "Everything in this backup is already here."
- `upsertNote` goes, since restore was its only caller.
- **Moving open notes:** `reload()` calls `replace()` when the saved position or size changed, unless the window has its own move waiting to be saved (then its save wins, as with text).
- **The CSP:**
  ```
  default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self' ipc: http://ipc.localhost; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'
  ```
  (`connect-src` gained `'self'` in the test build: SvelteKit fetches `_app/version.json` from the app's own origin to check for updates.)
  It goes in `app.security.csp` as an object, one directive per key. `dangerousDisableAssetCspModification: ["style-src"]` keeps Tauri from adding hashes there, so `'unsafe-inline'` holds for style attributes. Tauri still adds the script hashes.
- **Testing the CSP without the real notes:** a release build only applies the CSP as it ships. It also opens `notes.db`, and the installed app would take over through single-instance. So the check uses `bun tauri build --no-bundle --config` with a test identifier (`studio.wurks.stuckynotes.csp-test`) and product name. That build gets its own data folder, database and single-instance lock. Its folder is deleted afterwards, after asking.

## Architecture

- `src/lib/notes.ts`:
  - `restoreNotes(db: Db, notes: Note[]): Promise<void>`, the one-statement write above. Booleans go in as 0/1, as `changedFields` does today.
  - `changedFields` uses `Object.hasOwn(COLUMNS, key)`.
  - `upsertNote` is removed.
- `src/lib/ui/BackupSettings.svelte`: `pending` holds `{ notes, skipped, added, updated }`. `restore()` lists the notes again, calls `mergeBackup`, then `restoreNotes(db, merge.write)`, then announces the change and opens the visible restored notes as today.
- Note page (`src/routes/note/[id]/+page.svelte`): in `reload()`, after `note = fresh`, if `x`, `y`, `width` or `height` changed and `saveGeometry.pending()` is false, `await replace()`.
- `src/lib/settings.ts`: `noteBlur` goes from the type, the defaults and `readSettings`. A value already saved in `settings.json` is ignored, as unknown keys are now.
- `src-tauri/tauri.conf.json`: `app.security.csp` and `dangerousDisableAssetCspModification`. `devCsp` stays unset, so `tauri dev` (Vite and its hot reload) runs without a CSP, as now.

## Tasks

- [x] **N-06 and N-01.** Failing tests first:
  - In `notes.test.ts`: `updateNote(db, id, { toString: 'x' } as never)` changes nothing and doesn't throw on a missing column.
  - In `settings.test.ts`: `readSettings` doesn't return `noteBlur`, even when the store has it.
  - Then `Object.hasOwn`, and `noteBlur` removed.
- [x] **C-27: restore in one statement.** Failing tests first, in `notes.test.ts` against the real migrations:
  - `restoreNotes` adds new notes and replaces older ones, times and Trash state included (what `upsertNote`'s tests checked).
  - A note in the database edited after the backup's copy keeps its text. A tie on `editedAt` with a newer `updatedAt` is replaced; a full tie isn't.
  - A batch with one bad note (a `kind` the schema's CHECK refuses) writes nothing at all.
  - Then `restoreNotes`, the confirm-time merge in `BackupSettings.svelte`, and `upsertNote` removed.
- [x] **C-27: open notes move.** Failing page tests first:
  - A reload whose saved rect changed moves the window there.
  - A reload with the same rect doesn't move it.
  - A reload while the window's own move is waiting to be saved doesn't move it.
  - Then the change in `reload()`. In the dev build: back up, move an open note, restore the backup, and the note goes back.
  - **Correction (dev build, 2026-12-01):** "move, then restore" can't put a note back. The move bumps `updated_at`, so the backup's copy is older and newer-wins keeps the move. The dev check used a backup whose copy was newer and at another place instead. It found a gap: a note goes home when it can (`targetRect()`), but `reload()` only compared `x`, `y`, `width` and `height`, so a restore that changed only the home didn't move the window. `homeX` and `homeY` are now compared too, with a page test. With that, the open note moved to its restored place.
- [ ] **CSP.** No unit test can see a CSP, so this is a build-and-look task:
  - Set the CSP and the style exemption in `tauri.conf.json`.
  - `bun tauri build --no-bundle --config '{"identifier":"studio.wurks.stuckynotes.csp-test","productName":"Stucky Notes CSP test"}'`, then run the exe from `src-tauri/target/release`.
  - In it: the welcome window, a new note (text and checklist), the Dashboard with Settings and the shortcuts dialog, fonts, both themes, opening a link, Back up. The WebView2 devtools console (if the release build allows it) or the log shows no CSP violations.
  - Then delete the test build's data folder, after asking.
  - **Result (2026-12-01):** the layout now logs every `securitypolicyviolation`, since a release build has no devtools. The first test build logged one block: SvelteKit's `_app/version.json` fetch, refused by `connect-src`. With `'self'` added, a second build ran with no violations. It covered the welcome window, the Dashboard, a new note window (typing synced to the list), the note pane, Settings, dark and light themes, the shortcuts dialog and the Save As dialog. The fonts and the inline style attributes (opacity, colours) all rendered.
- [x] **Checks and Win+D.**
  - `bun run check`, lint, `bun run test`, `cargo fmt --check`, `cargo clippy --all-targets -D warnings`, `cargo test`, and svelte-autofixer on `BackupSettings.svelte` and the note page.
  - In the dev build: a restore with a note edited while the dialog is open keeps the edit. **Passed:** the dialog offered "1 note replaced", the note was edited, and the confirm said "Everything in this backup is already here." with the edit kept.
  - The Win+D checklist above, with the owner.
  - Then push, CI green, merge into `1.2` locally, push `1.2`.

## Results (2026-12-01)

- **Checks:** `bun run check`, lint, `bun run test`, `cargo fmt --check`, `cargo clippy --all-targets -D warnings` and `cargo test` all pass, and CI is green on Windows and macOS. svelte-autofixer finds no issues; its only suggestion, on the note page's existing `bind:this`, is left alone.
- **CSP:** no violations in the release test build once `connect-src` allowed `'self'` (see the CSP task). The test build's data folders are deleted.
- **Restore, dev build:** an edit made while the confirm dialog is open survives. An open note moves to its restored place, after the home fix (see the open-notes task).
- **Win+D checklist** (steps 1 and 5–8, and the Win+D-twice sequence): passed, run by the owner on the dev build, with the probe running. The log shows the watcher lifting a note that lost its place on top (two "wasn't on top" lines, as in chunks 3 and 4), the setting going off and back to watching, and no errors.
