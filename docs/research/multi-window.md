# Multi-window plumbing and version compatibility

Research for ticket `docs/wayfinder/tickets/research-multi-window.md`. Checked 2026-11-27.

Sources are the Tauri v2 docs, the `tauri-apps/tauri` and `tauri-apps/plugins-workspace` source on GitHub (branches `dev` and `v2`), crates.io, npm, docs.rs and the SvelteKit docs. Where I read source code instead of docs, I say so. Confidence levels: **high** means a primary source states it or I read the code; **medium** means I inferred it from code or docs without running it; **low** means I'm guessing or didn't check.

## TL;DR

- `"windows": ["note-*"]` works. Capability `windows` entries are glob patterns, matched against the label every time a window calls the IPC. Windows created at runtime need nothing extra. (high)
- A window that matches no capability gets no IPC access at all. A label typo means a note window silently can't do anything. (high)
- `core:default` covers events and read-only window getters. It does **not** cover closing, dragging, moving, resizing, always-on-top, or creating windows. Add each one explicitly. (high)
- Create note windows from Rust, in an `async` command (`open_note(id)`). The global shortcut, the tray and single-instance all run in Rust and need the same code path. JS `new WebviewWindow` works, but every window that uses it needs the create permission. (medium, this is a judgement call)
- Pass the note id in the URL (`/note/<id>`) and also in the label (`note-<id>`). In production Tauri's asset handler falls back to `index.html` for unknown paths, so SvelteKit's SPA routing works there. (high)
- `tauri-plugin-sql` keeps **one pool per connection string**, shared by all windows. But each `Database.load()` call builds a **new** pool and replaces the old one. Preload the DB in `tauri.conf.json` and call `Database.get()` in windows. (high, from source)
- The plugin has **no transactions**. `BEGIN`/`COMMIT` sent as separate `execute()` calls land on different pooled connections and can lock the DB. Keep every write a single statement (UPSERT). (high)
- Sync pattern: after a successful write, `emit('note:changed', { id, from: myLabel })`. Every window `listen`s and re-reads from SQLite. Ignore events where `from` is your own label. (high for the API, medium for the pattern)
- Versions: tauri 2.12.7, @tauri-apps/cli 2.12.6, @tauri-apps/api 2.12.5. The CLI fails `tauri build` if an npm package and its crate differ in major/minor. (high)
- The official Tauri SvelteKit guide is out of date for SvelteKit 3. It still says to edit `svelte.config.js`, which SvelteKit 3 no longer reads. This project already puts the adapter config in `vite.config.ts`, which is correct. (high)

## 1. Capabilities and permissions for runtime windows

### Glob patterns in `windows`

The capability reference says of `windows`: "List of windows that are affected by this capability. Can be a glob pattern." `webviews` has the same wording. ([capability reference](https://v2.tauri.app/reference/acl/capability/))

The source doc comment on `Capability` in `tauri-utils` is clearer still:

> Windows can be added to a capability by exact name (e.g. `main-window`) or glob patterns like `*` or `admin-*`.

and:

> If a webview or its window is not matching any capability then it has no access to the IPC layer at all.

([crates/tauri-utils/src/acl/capability.rs](https://github.com/tauri-apps/tauri/blob/dev/crates/tauri-utils/src/acl/capability.rs))

The matching happens at runtime. `crates/tauri/src/ipc/authority.rs` resolves each command by checking `cmd.windows.iter().any(|w| w.matches(window))` against the calling window's label. So a window labelled `note-3f2a...` created ten minutes after launch matches `note-*` with no extra setup. (high, read in source)

You don't need `Manager::add_capability` (runtime capabilities, behind the `dynamic-acl` feature). A static glob covers this case. ([crates/tauri/src/lib.rs](https://github.com/tauri-apps/tauri/blob/dev/crates/tauri/src/lib.rs))

Labels may contain only alphanumerics plus `-`, `/`, `:` and `_` ([WebviewWindow constructor](https://v2.tauri.app/reference/javascript/api/namespacewebviewwindow/)). `note-<uuid>` with a hyphenated UUID is fine.

### How capability files are found

Files in `src-tauri/capabilities/` are enabled by default. Once you list capabilities in `tauri.conf.json` (`app.security.capabilities`), only the listed ones are used. ([capabilities](https://v2.tauri.app/security/capabilities/)) If a window is in several capabilities, it gets the union of all of them.

### What the default sets contain

From [core permissions](https://v2.tauri.app/reference/acl/core-permissions/):

- `core:default` = `core:app:default`, `core:event:default`, `core:image:default`, `core:menu:default`, `core:path:default`, `core:resources:default`, `core:tray:default`, `core:webview:default`, `core:window:default`.
- `core:event:default` = `allow-listen`, `allow-unlisten`, `allow-emit`, `allow-emit-to`. So events work out of the box.
- `core:window:default` is 28 permissions, almost all getters (`allow-inner-position`, `allow-outer-size`, `allow-is-visible`, `allow-current-monitor`, ...). It does **not** include `allow-close`, `allow-start-dragging`, `allow-set-position`, `allow-set-size`, `allow-set-always-on-top`, `allow-hide`, `allow-show`, `allow-set-focus` or `allow-destroy`.
- `core:webview:default` does **not** include `core:webview:allow-create-webview-window`. JS `new WebviewWindow(...)` needs that one. ([WebviewWindow docs](https://v2.tauri.app/reference/javascript/api/namespacewebviewwindow/))

`data-tauri-drag-region` and `startDragging()` need `core:window:allow-start-dragging`. Custom title-bar buttons need `core:window:allow-minimize`, `core:window:allow-toggle-maximize` and `core:window:allow-close`. ([window customization](https://v2.tauri.app/learn/window-customization/))

### Plugin default sets

Read from each plugin's `permissions/default.toml` on the `v2` branch of [plugins-workspace](https://github.com/tauri-apps/plugins-workspace/tree/v2/plugins):

| Plugin          | `<plugin>:default` grants                                                                     | Gotcha                                                                                                                                                                                                |
| --------------- | --------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| sql             | `allow-close`, `allow-load`, `allow-select`                                                   | No `allow-execute`. Writes fail until you add `sql:allow-execute`.                                                                                                                                    |
| store           | every operation (load, get, set, delete, save, ...)                                           | none                                                                                                                                                                                                  |
| global-shortcut | **nothing** (empty list, on purpose)                                                          | Add `allow-register`, `allow-unregister`, `allow-is-registered` (or `-all` variants) if JS registers shortcuts. Not needed if you register them in Rust.                                              |
| autostart       | `allow-enable`, `allow-disable`, `allow-is-enabled`                                           | none                                                                                                                                                                                                  |
| updater         | `allow-check`, `allow-download`, `allow-install`, `allow-download-and-install`                | none                                                                                                                                                                                                  |
| opener          | `allow-open-url`, `allow-reveal-item-in-dir`, `allow-default-urls` (mailto, tel, http, https) | Other URL schemes or paths need a scope.                                                                                                                                                              |
| single-instance | no permissions (Rust-only, no npm package)                                                    | Register it **first** in the builder. The README says plugins run in the order they were added. ([README](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/single-instance/README.md)) |

Your own `#[tauri::command]`s are callable from every window by default. You can restrict them with `AppManifest::commands` in `build.rs`. ([capabilities](https://v2.tauri.app/security/capabilities/))

### A starting point for Stucky Notes

Three files, split by trust level. The docs advise exposing window creation only to higher-privileged windows. If note windows create notes through a Rust `open_note` command, they never need the create permission.

`src-tauri/capabilities/notes.json`:

```json
{
	"$schema": "../gen/schemas/desktop-schema.json",
	"identifier": "notes",
	"description": "Every note window",
	"windows": ["note-*"],
	"permissions": [
		"core:default",
		"core:window:allow-start-dragging",
		"core:window:allow-close",
		"core:window:allow-set-position",
		"core:window:allow-set-size",
		"core:window:allow-set-always-on-top",
		"core:window:allow-set-focus",
		"sql:default",
		"sql:allow-execute",
		"store:default"
	]
}
```

`src-tauri/capabilities/dashboard.json`: `"windows": ["dashboard"]`, with `core:default`, `core:window:allow-show`, `core:window:allow-hide`, `core:window:allow-set-focus`, `core:window:allow-close`, `sql:default`, `sql:allow-execute`, `store:default`, `opener:default`, `updater:default`. Add `core:webview:allow-create-webview-window` only if the dashboard creates windows from JS.

`src-tauri/capabilities/settings.json`: `"windows": ["settings"]`, with `core:default`, `store:default`, `autostart:default`, and the global-shortcut permissions if the settings page re-registers shortcuts from JS.

I haven't built this yet. The exact list will change once the note window's chrome is designed. (medium)

### Common mistakes

1. Label and glob don't match (`note_x` vs `note-*`). The window loads fine but every `invoke` is denied. (high)
2. Assuming `core:default` lets a window close or move itself. It only covers getters. (high)
3. Forgetting `sql:allow-execute`. Reads work, writes fail. (high)
4. Expecting `global-shortcut:default` to do something. It's empty. (high)
5. Adding a new file to `capabilities/` after listing capabilities in `tauri.conf.json`. The new file is ignored. (high)
6. Granting window creation to every window when one Rust command would do. (high that the docs advise against it)

## 2. Creating windows and telling them which note they show

### JS or Rust?

Both create the same thing.

- **JS:** `new WebviewWindow('note-<id>', { url: '/note/<id>', ... })` from `@tauri-apps/api/webviewWindow`. Creation is async. Listen for `tauri://created` and `tauri://error`. A duplicate label fires `tauri://error`, so check `WebviewWindow.getByLabel(label)` first and focus the existing window. Needs `core:webview:allow-create-webview-window` in the caller's capability. ([docs](https://v2.tauri.app/reference/javascript/api/namespacewebviewwindow/))
- **Rust:** `tauri::WebviewWindowBuilder::new(&app, label, tauri::WebviewUrl::App("note/<id>".into())).build()`. docs.rs has a known-issue note: on Windows this **deadlocks when called from a synchronous command or event handler**. Use an `async` command or a separate thread. ([docs.rs WebviewWindowBuilder](https://docs.rs/tauri/latest/tauri/webview/struct.WebviewWindowBuilder.html), tauri 2.12.7)

My recommendation is one `async fn open_note(app: AppHandle, id: String)` command in Rust. Reasons:

- The global shortcut "new note", the tray menu and the single-instance callback (second launch) all fire in Rust. They need to open windows when no webview is running JS, and the dashboard may be hidden or closed.
- Window defaults (size, decorations, skip-taskbar, transparency) live in one place.
- Note windows then call `invoke('open_note', { id })`. That's an app command, allowed by default, with no window-creation permission.

The cost is that you write a little Rust from day one. The `async` rule is the one trap to remember. (medium, judgement call)

### Passing the note id

| Option                     | Survives reload | Notes                                                                                                                                                                                                                                                       |
| -------------------------- | --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Route `/note/<id>`         | yes             | `src/routes/note/[id]/+page.svelte`, read `page.params.id` from `$app/state`. One route per window type. Recommended.                                                                                                                                       |
| Query string `/?note=<id>` | yes             | Works, but every window type then shares one route.                                                                                                                                                                                                         |
| Label `note-<id>`          | yes             | `getCurrentWebviewWindow().label` is sync and always there. A good backup or sanity check.                                                                                                                                                                  |
| `initialization_script`    | yes             | Runs "after the global object has been created" and before the HTML is parsed, main frame only ([docs.rs](https://docs.rs/tauri/latest/tauri/webview/struct.WebviewWindowBuilder.html)). Rust-only, and it hides state from the URL. Don't use it for this. |
| Event sent after creation  | no              | Racy. The new window may not have registered its listener yet, so the event is lost. Don't.                                                                                                                                                                 |

Use the route and the label together. The window then loads its own note from SQLite. Don't push note content into a new window. (high for the mechanics, medium for the recommendation)

### Does SPA routing work for `/note/<id>`?

Yes, in both modes.

- **Dev:** the window loads from `devUrl` (Vite on 1420), and SvelteKit's dev server handles any path.
- **Production:** Tauri serves the bundled `build/` folder. `Manager::get_asset` tries `path`, then `path.html`, then `path/index.html`, then **falls back to `index.html`**, and only then errors. ([crates/tauri/src/manager/mod.rs](https://github.com/tauri-apps/tauri/blob/dev/crates/tauri/src/manager/mod.rs), `get_asset`) adapter-static with `fallback: 'index.html'` writes exactly that file. So `/note/abc` gets the SPA shell and the client router takes over. (high, read in source)

The fallback has to be named `index.html`. With `200.html`, Tauri's last fallback would find no `index.html` for unknown paths. The project's current config is correct.

SvelteKit docs: "Single-page app fallback pages will always use absolute paths, regardless of this setting" (`paths.relative`), so nested routes don't break asset URLs. ([SvelteKit configuration](https://svelte.dev/docs/kit/configuration))

## 3. `tauri-plugin-sql` with many windows

Everything here comes from reading the plugin source at version 2.6.0 (`plugins/sql/src/{lib,commands,wrapper}.rs`, `guest-js/index.ts` on the [v2 branch](https://github.com/tauri-apps/plugins-workspace/tree/v2/plugins/sql)) unless noted. (high)

### Is the pool shared?

Yes, but `load()` replaces it.

- The plugin holds `DbInstances(RwLock<HashMap<String, DbPool>>)` as app state, keyed by the connection string. A JS `Database` object holds only that string. `execute` and `select` look the pool up by string. So all windows share whatever pool sits under `"sqlite:notes.db"`.
- **But** the `load` command always calls `DbPool::connect(...)` and then `insert`s the result. Each `Database.load()` builds a fresh sqlx pool (default `max_connections: 10`, [sqlx 0.8.6 source](https://github.com/launchbadge/sqlx/blob/v0.8.6/sqlx-core/src/pool/options.rs)) and drops the previous one. Twenty note windows each calling `load()` at startup churn through twenty pools. It works, but it's wasteful.
- `Database.close()` with no argument closes **every** pool. With an argument it closes that pool for every window, and the closed pool stays in the map. Never call `close()` from a note window's teardown.
- The JSDoc for `Database.get()` says it defers connecting "until the first invocation". The Rust side doesn't do that. `execute`/`select` return `DatabaseNotLoaded` if nothing loaded or preloaded that string. So `get()` only works after a preload or an earlier `load()`.

**Do this:** preload in `tauri.conf.json` and use `Database.get()` everywhere.

```json
{ "plugins": { "sql": { "preload": ["sqlite:notes.db"] } } }
```

```ts
// src/lib/db.ts
import Database from '@tauri-apps/plugin-sql';
export const db = Database.get('sqlite:notes.db');
```

Preload connects and runs migrations in the plugin's `setup`, before any window exists. That removes the startup race too.

### Where the file lives

`sqlite:notes.db` resolves against `app_config_dir()` (`path_mapper` in `wrapper.rs`). On Windows that's `%APPDATA%\<identifier>\notes.db`. Pick the bundle `identifier` before the first real data lands. (high for the code path, medium for the exact Windows folder)

### Migrations

- Register them in Rust: `tauri_plugin_sql::Builder::new().add_migrations("sqlite:notes.db", vec![Migration { version: 1, description: "...", sql: "...", kind: MigrationKind::Up }])`.
- They run the first time that connection string connects, either at preload or at the first `load()`. The plugin removes them from its map after that, so they run once per app launch. sqlx records applied versions in the DB, so each version applies once per database.
- Only `MigrationKind::Up` runs. `Down` never runs.
- Each migration runs in a transaction ([plugin docs](https://v2.tauri.app/plugin/sql/)). So you can't put `PRAGMA journal_mode=WAL` in a migration, because SQLite won't change into or out of WAL inside a transaction. (medium, the last point is SQLite behaviour I didn't re-check here)
- Never edit a migration that has shipped. sqlx checksums applied migrations. (medium)

### Concurrency, locking, WAL

- **Measured in chunk 2: a new `notes.db` comes up in WAL mode** (`PRAGMA journal_mode` returns `wal`, and `notes.db-wal` / `notes.db-shm` appear beside it). The source reading below expected sqlx's default rollback journal; the running app says otherwise. sqlx's other defaults: busy timeout 5 s, `foreign_keys` on, `synchronous` FULL. ([docs.rs SqliteConnectOptions](https://docs.rs/sqlx/0.8.6/sqlx/sqlite/struct.SqliteConnectOptions.html))
- All windows go through one process and one pool. Contention between windows is ordinary SQLite locking inside one process, and the 5 s busy timeout absorbs it. For small debounced single-row writes from a handful of note windows that's fine.
- WAL is already on, so nothing to do. Back up or copy the database only while the app is closed, or the newest writes may still be in `notes.db-wal`.
- **No transactions.** Issue [#886](https://github.com/tauri-apps/plugins-workspace/issues/886) is open. Comments from July 2026 confirm that `BEGIN`/`COMMIT`/`ROLLBACK` sent as separate `execute()` calls run on different pooled connections. A rollback silently does nothing, and a dangling `BEGIN` can leave the DB returning "database is locked". One workaround is a single `execute('BEGIN; ...; COMMIT;')` string. PR [#2784](https://github.com/tauri-apps/plugins-workspace/pull/2784) (configurable pool size) is still open.
- **Numbers bind as f64.** `execute` binds every JSON number with `as_f64()`. INTEGER-affinity columns convert whole values back to integers, so ids and millisecond timestamps are fine. Don't rely on exact integer typing in untyped columns. (high for the binding, medium for the consequence)

### Plugin from JS, or Rust commands?

For a beginner I'd start with the plugin from JS and keep the door open.

|                   | Plugin from JS                       | Own Rust commands (sqlx or rusqlite)        |
| ----------------- | ------------------------------------ | ------------------------------------------- |
| Rust to write     | builder line plus migrations         | commands, state, error types, serde structs |
| Transactions      | none                                 | yes                                         |
| Where events fire | each window emits after writing      | Rust emits once, after commit               |
| Typing            | SQL strings in TS, rows as `unknown` | Rust structs, TS types by hand or generated |
| Debugging         | browser devtools                     | Rust logs plus devtools                     |

A sticky-notes data model fits single-statement writes: `INSERT ... ON CONFLICT(id) DO UPDATE` for saves, plain `DELETE`. So the missing transactions don't hurt yet. Put all SQL in one module (`#lib/db.ts`) so a later switch to Rust commands touches one file. If you later need atomic multi-row writes (reordering, bulk import, undo), that's the moment to move writes into Rust. There, `app.state::<tauri_plugin_sql::DbInstances>()` exposes the same pools, and `DbPool::Sqlite(pool)` is a public variant. (medium, judgement call)

## 4. Cross-window sync with events

### What the API does

- JS `emit(event, payload)` "Emits an event to all targets". `emitTo(target, event, payload)` emits to targets matching a label. ([event API](https://v2.tauri.app/reference/javascript/api/namespaceevent/))
- JS `listen(event, handler)` from `@tauri-apps/api/event` defaults to target `{ kind: 'Any' }`, so it hears every emit, including `emitTo` sent to other windows. `getCurrentWebviewWindow().listen(...)` listens with target `{ kind: 'WebviewWindow', label: <self> }`, so it hears global emits plus emits aimed at this window. ([packages/api/src/event.ts](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/event.ts), [webviewWindow.ts](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/webviewWindow.ts), read in source)
- On the Rust side the rule is narrower: "Webview-specific events are **not** triggered to regular global event listeners". Use `listen_any` there. ([calling the frontend](https://v2.tauri.app/develop/calling-frontend/))
- The emitter receives its own global event too. The `Event<T>` object has `event`, `id` and `payload`, and no sender label. Put the sender in the payload. (high, from the `Event` interface in `event.ts`)
- Event names may contain only alphanumerics, `-`, `/`, `:` and `_`. `note:changed` is fine, `note.changed` is not.
- Payloads are JSON. The docs say events are for small data and "not designed for low latency or high throughput". Async listeners can see rapid events out of order.
- Listeners bound to a window are removed when that window is destroyed. You still need to unlisten when a component unmounts, because SPA navigation doesn't remove them. Don't call `unlisten` before the `listen` promise resolves.
- Events aren't covered by capabilities beyond `core:event:*`, so any window can emit anything. Treat payloads as hints, not commands.

### Recommended pattern

Let SQLite be the source of truth. Make events tiny invalidation notices.

```ts
// #lib/sync.ts
import { emit, listen } from '@tauri-apps/api/event';
import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow';

const me = getCurrentWebviewWindow().label;

export type NoteChanged = { id: string; kind: 'created' | 'updated' | 'deleted'; from: string };

export function announce(id: string, kind: NoteChanged['kind']) {
	return emit('note:changed', { id, kind, from: me } satisfies NoteChanged);
}

export function onNoteChanged(cb: (e: NoteChanged) => void) {
	const p = listen<NoteChanged>('note:changed', (ev) => {
		if (ev.payload.from !== me) cb(ev.payload);
	});
	return () => void p.then((unlisten) => unlisten());
}
```

In a component, `$effect(() => onNoteChanged(...))`. The returned function is the effect's cleanup.

Rules:

1. Emit only **after** the write succeeds.
2. Receivers re-read by id. The dashboard refreshes its list, and the window for that note reloads it if it isn't the writer.
3. A window must not save in response to a remote change. Otherwise two open copies ping-pong.
4. A global `emit` to every window is fine at this scale. `emitTo('note-<id>')` plus `emitTo('dashboard')` would cut wakeups, but then you have to remember every interested window. Start with global.
5. Settings need no custom events. The store plugin already does `app.emit("store://change", { path, key, value, ... })` on every `set`/`delete` ([plugins/store/src/store.rs](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/store/src/store.rs)). Use `store.onKeyChange` / `onChange` in each window. `load('settings.json')` returns the existing store if one is loaded, so all windows share one Rust-side copy.

If writes move to Rust later, the command does `app.emit("note:changed", ...)` after commit, and the JS listeners stay the same.

## 5. Versions and compatibility

### Latest stable on 2026-11-27

Queried from the crates.io and npm registries.

| Package                 | crate  | npm              |
| ----------------------- | ------ | ---------------- |
| tauri / @tauri-apps/api | 2.12.7 | 2.12.5           |
| tauri-build             | 2.7.6  | n/a              |
| @tauri-apps/cli         | n/a    | 2.12.6           |
| sql                     | 2.6.0  | 2.6.0            |
| store                   | 2.5.1  | 2.5.1            |
| global-shortcut         | 2.4.1  | 2.4.1            |
| single-instance         | 2.5.5  | none (Rust-only) |
| autostart               | 2.7.0  | 2.7.0            |
| updater                 | 2.14.1 | 2.14.1           |
| opener                  | 2.7.3  | 2.7.3            |

- Plugin crate and npm versions have moved in lockstep since 2.2.0 (sql CHANGELOG).
- `tauri build` checks that each npm package and its Rust crate share **major and minor**. If not it stops with "Found version mismatched Tauri packages" (`--ignore-version-mismatches` overrides). ([crates/tauri-cli/src/info/plugins.rs](https://github.com/tauri-apps/tauri/blob/dev/crates/tauri-cli/src/info/plugins.rs)) Upgrade both sides together.
- MSRV is Rust 1.90 (sql CHANGELOG 2.5.0: "Update MSRV to 1.90 to match tauri"). Rust isn't installed on this machine yet (see `install-rust` ticket).
- Tauri **3.0 alphas** exist on npm's `next` tag (`@tauri-apps/cli@3.0.0-alpha.6`, `@tauri-apps/api@3.0.0-alpha.3`, plugins `3.0.0-alpha.3`). `bun add @tauri-apps/cli@latest` still gives 2.x. Stay on 2.x and pin `^2` so nothing pulls an alpha.

### SvelteKit 3, Vite 8, Bun

- **Vite 8:** Tauri's own repo moved its example apps to Vite 8 and vite-plugin-svelte 7 in March 2026 ([PR #15103](https://github.com/tauri-apps/tauri/pull/15103), merged). The `create-tauri-app` SvelteKit template uses `vite ^8.0.16`. Nothing in Tauri depends on the bundler. Its JS packages are plain ESM. I found no open Tauri issue blaming Vite 8 or rolldown. (high that it's supported, medium that there are no edge cases)
- **SvelteKit 3:** I found no Tauri-specific breakage. The gap is docs. The [Tauri SvelteKit guide](https://v2.tauri.app/start/frontend/sveltekit/) still says to edit `svelte.config.js`, and the `create-tauri-app` template still ships SvelteKit `^2.65.1` with a `svelte.config.js`. SvelteKit 3 says config in `svelte.config.js` "is no longer supported" and moved it into the `sveltekit()` options in `vite.config` ([migration guide](https://svelte.dev/docs/kit/migrating-to-sveltekit-3)). This project already does that. Other SvelteKit 3 changes worth knowing: `$app/stores` is gone (use `$app/state`), `$app/environment` is now `$app/env`, `$lib` became `#lib`, and `goto` now rejects for URLs with no route. (high)
- **Bun:** the Tauri CLI detects Bun from `bun.lock`/`bun.lockb` or the `bun/` user agent. It runs `bun` for `beforeDevCommand`. For the version-mismatch check it shells out to `npm list`, because Bun has no `list` command ([crates/tauri-cli/src/helpers/npm.rs](https://github.com/tauri-apps/tauri/blob/dev/crates/tauri-cli/src/helpers/npm.rs)). So `npm` must be on PATH. It is here (Node 22.22.3, npm 12.0.2, Bun 1.3.2). (high from source, medium that nothing else bites)
- **Windows dev gotcha:** if `tauri dev` is killed abnormally (Task Manager, `taskkill /F` without `/T`, or a parent Node process exiting), Vite keeps running on 1420. With `strictPort: true` the next `bun tauri dev` fails. Ctrl+C cleans up properly. Open issue [#15930](https://github.com/tauri-apps/tauri/issues/15930). (high)

### The official steps for adding Tauri to an existing project

From [Create a project, manual setup](https://v2.tauri.app/start/create-project/) plus the [SvelteKit page](https://v2.tauri.app/start/frontend/sveltekit/), adapted to this repo:

1. `bun add -D @tauri-apps/cli@latest`
2. `bun tauri init`. Answers for this repo:
   - app name and window title: `Stucky Notes`
   - web assets location: `../build` (the SvelteKit guide's `frontendDist`; the generic guide's `..` is for plain Vite)
   - dev server URL: `http://localhost:1420`. The guide says 5173, but this project's `vite.config.ts` pins 1420. They must match.
   - frontend dev command: `bun run dev`
   - frontend build command: `bun run build`
3. Check `src-tauri/tauri.conf.json` `build`: `beforeDevCommand`, `beforeBuildCommand`, `devUrl`, `frontendDist: "../build"`.
4. adapter-static with `fallback: 'index.html'` (done, in `vite.config.ts` instead of the guide's `svelte.config.js`).
5. `export const ssr = false` in `src/routes/+layout.ts` (done). The guide recommends SPA mode without prerendering, since `load` has no Tauri API during a prerender build.
6. Vite ignores `**/src-tauri/**` (done).
7. `bun tauri dev`.
8. Add plugins one at a time with `bun tauri add sql` (and so on). Then enable the `sqlite` feature on the crate (`features = ["sqlite"]`). The plugin ships with no driver enabled.

The Tauri Vite page also recommends `envPrefix: ['VITE_', 'TAURI_ENV_*']` and `build.target` = `'chrome105'` on Windows. The `create-tauri-app` template binds `server.host` to `"127.0.0.1"`. These are optional. (high that the docs say this)

## Open questions and things I didn't verify

- I didn't build a running app. Every "works" above comes from docs or source, not a test run.
- What happens to in-flight queries when a repeated `load()` drops an old pool. I didn't trace sqlx's drop behaviour. Preloading sidesteps it.
- Quitting when the last window closes is the default. A tray app needs `RunEvent::ExitRequested { api, .. } => api.prevent_exit()` (the API exists in `crates/tauri/src/app.rs`). I didn't research the tray and close flow. It probably belongs in `note-lifecycle`.
- Exact behaviour of `core:window:allow-set-position` etc. with multiple monitors and DPI. See `research-monitors-dpi`.
