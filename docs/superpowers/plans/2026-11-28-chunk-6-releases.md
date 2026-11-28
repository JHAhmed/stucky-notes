# Chunk 6: Releases Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pushing a version tag builds a signed Windows installer on GitHub. Installed copies find new versions, download them in the background, and offer "Restart to update" in the tray. On the way, desktop notes come forward while you use them.

**Architecture:**

- A GitHub Action on `v*` tags builds the NSIS installer with `tauri-action` and signs the update with Tauri's updater key. It puts the installer and `latest.json` in a **draft** release, and you publish it by hand.
- The updater runs entirely in Rust. No page is involved, because the app can run with no windows open.
  - A background thread checks at launch and every 6 hours.
  - It downloads a new version as soon as it finds one, then adds "Restart to update to x.y.z" to the tray menu.
  - The version number lives in `package.json` only.
- **Desktop notes come forward while focused.** A desktop note drops its "on bottom" flag while it has focus and gets it back when it loses focus. This fixes new notes and opened notes staying hidden under other apps (THOUGHTS.md).

**Tech Stack:** Tauri 2.12.7, `tauri-plugin-updater` 2.14.1 (Rust only), `tauri-apps/tauri-action@v1`, GitHub Actions on `windows-latest`, Bun.

**Spec:**

- [Where app updates are published](../../wayfinder/tickets/updater-hosting.md)
- [Who the first release is for](../../wayfinder/tickets/first-audience.md)
- [Window layer modes per note](../../wayfinder/tickets/window-layers.md)
- The roadmap's chunk 6 row
- Decisions from 2026-11-28 (this plan):
  - Fix the hidden-note problem inside this chunk.
  - Releases are drafts that you publish by hand.
  - Updates wait for "Restart to update" in the tray.

## Global Constraints

- Windows 11 only. The only bundle is NSIS (`setup.exe`), installed per user, so no admin prompt.
- No Windows code signing yet. Testers click through SmartScreen ("More info" → "Run anyway").
- Updater signing uses Tauri's own key pair:
  - The **public** key is committed in `tauri.conf.json`.
  - The **private** key and its password live only on your machine and in GitHub secrets (`TAURI_SIGNING_PRIVATE_KEY`, `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`). They never go in the repo or the chat.
- Updates come from `https://github.com/JHAhmed/stucky-notes/releases/latest/download/latest.json`. GitHub's "latest" skips drafts, so a draft reaches nobody until you publish it.
- Plugin versions: `tauri-plugin-updater = "2.14"` (it requires `tauri ^2.12`). No npm package, because no page uses the updater.
- Actions: `actions/checkout@v7`, `oven-sh/setup-bun@v2`, `dtolnay/rust-toolchain@stable`, `Swatinem/rust-cache@v2`, `tauri-apps/tauri-action@v1`.
- Rust indent is 2 spaces (`rustfmt.toml`). Run Cargo in PowerShell after the PATH refresh. Run the Svelte autofixer on every changed component.
- Debug builds never check for updates.

## Files

| File                                            | Responsibility                                                                             |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `src-tauri/src/notes.rs` (modify)               | `open_note` takes `focus`; `set_note_raised`; `save_all` before exit                       |
| `src-tauri/src/lib.rs` (modify)                 | Register `set_note_raised` and the updater plugin; start the update watcher                |
| `src/lib/note-window.ts` (modify)               | `openNoteWindow(id, focus)`, `setNoteRaised`                                               |
| `src/routes/note/[id]/+page.svelte` (modify)    | Rise while focused; `?focus`; flush on `app:before-exit`                                   |
| `src/routes/dev/storage/+page.svelte` (modify)  | Open window brings the note forward                                                        |
| `src-tauri/src/updates.rs` (create)             | Check, download, keep the pending update, install                                          |
| `src-tauri/src/tray.rs` (modify)                | The menu as a function, with an optional "Restart to update" item; Quit saves first        |
| `src-tauri/tauri.conf.json` (modify)            | Version from `package.json`, NSIS only, updater artifacts, updater public key and endpoint |
| `package.json`, `src-tauri/Cargo.toml` (modify) | Version 0.1.0; the updater crate                                                           |
| `.github/workflows/release.yml` (create)        | Tag → test → build → draft release                                                         |
| `docs/releasing.md` (create)                    | How to cut a release, and the one-time key setup                                           |

---

### Task 1: Desktop notes come forward while you use them

**Tauri concepts:**

- **Z-order flags.** An "on desktop" note has Windows' bottom flag, which keeps it under every other window, even while focused. Clearing that flag doesn't move the window, so the command also lifts it: setting always-on-top and clearing it again leaves the window at the top of the normal (non-topmost) windows.
- **Focus from the hotkey and the tray.** Windows only lets an app take focus right after you interact with it. A hotkey press or a tray click counts, so `setFocus` works for new notes.

**Files:**

- Modify: `src-tauri/src/notes.rs`, `src-tauri/src/lib.rs`
- Modify: `src/lib/note-window.ts`
- Modify: `src/routes/note/[id]/+page.svelte`, `src/routes/dev/storage/+page.svelte`

**Interfaces:**

- Produces:
  - `open_note(app, id: String, focus: bool)`; `openNoteWindow(id: string, focus = false)`
  - `set_note_raised(window, raised: bool)`; `setNoteRaised(raised: boolean)`

- [ ] **Step 1: `open_note` takes `focus`, and add `set_note_raised`**

In `src-tauri/src/notes.rs`, replace `open_note` with:

```rust
/// Opens the note's window, or shows it if it's already open. With focus,
/// it also comes forward (the Dashboard's Open); without, it stays where it
/// is in the stack (notes reopening at launch).
/// The window starts hidden: the note page moves it to its saved spot and
/// then shows it through set_note_layer.
// Async because building a window from a sync command deadlocks on Windows.
#[tauri::command]
pub async fn open_note(app: AppHandle, id: String, focus: bool) -> Result<(), String> {
  if let Some(window) = app.get_webview_window(&label(&id)) {
    window.show().map_err(|e| e.to_string())?;
    if focus {
      window.set_focus().map_err(|e| e.to_string())?;
    }
    return Ok(());
  }
  let path = if focus {
    format!("note/{id}?focus")
  } else {
    format!("note/{id}")
  };
  build_note_window(&app, &id, path).map_err(|e| e.to_string())
}
```

After `set_note_layer`, add:

```rust
/// A desktop note comes forward while you're using it and sinks under
/// everything again when you're done. On-top notes never call this.
#[tauri::command]
pub fn set_note_raised(window: WebviewWindow, raised: bool) -> Result<(), String> {
  let result = if raised {
    // Clearing the bottom flag leaves the window where it is in the stack.
    // Setting and clearing "on top" lifts it above the other normal windows.
    window
      .set_always_on_bottom(false)
      .and_then(|_| window.set_always_on_top(true))
      .and_then(|_| window.set_always_on_top(false))
  } else {
    window.set_always_on_bottom(true)
  };
  result.map_err(|e| e.to_string())
}
```

In `src-tauri/src/lib.rs`, add `notes::set_note_raised` to `generate_handler!`.

- [ ] **Step 2: The JS side**

In `src/lib/note-window.ts`:

```ts
/** focus: bring the note forward (an explicit Open), not just show it. */
export function openNoteWindow(id: string, focus = false): Promise<void> {
	return invoke('open_note', { id, focus });
}

/** A desktop note rises while focused and sinks when it loses focus. */
export function setNoteRaised(raised: boolean): Promise<void> {
	return invoke('set_note_raised', { raised });
}
```

In `src/routes/dev/storage/+page.svelte`, the "Open window" button calls `openNoteWindow(note.id, true)`. The show/hide toggle keeps `openNoteWindow(note.id)`, and so does the restore chore.

- [ ] **Step 3: The note page**

In `src/routes/note/[id]/+page.svelte`:

- Import `setNoteRaised` from `#lib/note-window.ts`.
- Next to `isNew`:

```ts
// "?focus": opened on purpose (the Dashboard's Open), so come forward.
const wantsFocus = isNew || new URLSearchParams(location.search).has('focus');
```

- In `setUp`, move the `if (isNew) { … }` block to the **end**, after the listeners, so the focus event it causes is heard. It becomes:

```ts
if (wantsFocus) {
	await appWindow.setFocus();
	if (isNew) {
		await tick();
		document.querySelector<HTMLElement>('[data-row-id]')?.focus();
	}
}
```

- The `onFocusChanged` handler becomes:

```ts
await appWindow.onFocusChanged(({ payload }) => {
	focused = payload;
	if (note?.layer === 'desktop') void setNoteRaised(payload);
	// Never hold unsaved text while another window might edit this note.
	if (!payload) saveContent.flush();
});
```

- In `togglePin`, after `await setNoteLayer(layer);`, add:

```ts
// Pinning to the desktop while you're using the note shouldn't drop it
// under everything until you click away.
if (layer === 'desktop' && focused) await setNoteRaised(true);
```

- [ ] **Step 4: Check and commit**

```powershell
npx -y @sveltejs/mcp svelte-autofixer "./src/routes/note/[id]/+page.svelte"
npx -y @sveltejs/mcp svelte-autofixer "./src/routes/dev/storage/+page.svelte"
bun run check
bunx eslint .
bunx prettier --check src
bun run test
```

From `src-tauri`: `cargo clippy --all-targets -- -D warnings` and `cargo fmt --check`.

Quick check in `bun tauri dev`, with another app (a browser) maximised and focused:

- Ctrl+Alt+N: the new note appears in front of the browser. Click the browser, and the note sinks under it.
- `/dev/storage` → Open window on a hidden-behind desktop note: it comes forward.
- An on-top note behaves as before.

```bash
git add src src-tauri
git commit -m "Desktop notes come forward while focused; Open brings a note forward"
```

---

### Task 2: One version number, the signing key and the bundle settings

**Tauri concepts:**

- **Update signing.** The updater only installs a file signed by your private key and checked against the public key built into the app. That key pair is yours, free, and separate from Windows code signing. If the private key is lost, installed copies can never update again, so back it up.
- **Updater artifacts.** With `createUpdaterArtifacts`, `tauri build` also writes a `.sig` signature next to the installer. `tauri-action` turns those into `latest.json`, which says which version is newest and where to download it.
- **The version.** `"version": "../package.json"` makes Tauri read the version from `package.json`, so a release changes one file.

**Files:**

- Modify: `package.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`
- Create: `docs/releasing.md`

- [ ] **Step 1: Generate the key pair (you, in PowerShell)**

I don't touch the private key. Run:

```powershell
bun tauri signer generate -w "$HOME\.tauri\stucky-notes.key"
```

Choose a password and keep it in your password manager. The command writes `stucky-notes.key` (private) and `stucky-notes.key.pub` (public). Back up the private key somewhere outside this PC.

Then add both secrets to the repo. Each command reads from your machine and sends the value straight to GitHub:

```powershell
Get-Content "$HOME\.tauri\stucky-notes.key" -Raw | gh secret set TAURI_SIGNING_PRIVATE_KEY --repo JHAhmed/stucky-notes
gh secret set TAURI_SIGNING_PRIVATE_KEY_PASSWORD --repo JHAhmed/stucky-notes
```

The second command asks for the password. Tell me when both are set. I'll read only the `.pub` file, which is public.

- [ ] **Step 2: The version**

- `package.json`: `"version": "0.1.0"`.
- `src-tauri/tauri.conf.json`: `"version": "../package.json"`.

`Cargo.toml` keeps `version = "0.1.0"`. Tauri ignores it when the config has a version.

- [ ] **Step 3: Bundle and updater settings**

In `src-tauri/tauri.conf.json`:

- `bundle.targets`: `["nsis"]`
- Add `"createUpdaterArtifacts": true` to `bundle`.
- Add to `plugins`:

```json
		"updater": {
			"pubkey": "<the whole contents of stucky-notes.key.pub>",
			"endpoints": ["https://github.com/JHAhmed/stucky-notes/releases/latest/download/latest.json"],
			"windows": {
				"installMode": "passive"
			}
		}
```

`passive` shows the installer's progress bar with no questions.

In `src-tauri/Cargo.toml` under `[dependencies]`: `tauri-plugin-updater = "2.14"`.

- [ ] **Step 4: `docs/releasing.md`**

```markdown
# Releasing

Releases are built by `.github/workflows/release.yml` when a `v*` tag is pushed. Installed copies update from the newest **published** release.

## One-time setup

1. `bun tauri signer generate -w "$HOME\.tauri\stucky-notes.key"`, with a password.
2. Back up `stucky-notes.key` and its password. Without them, installed copies can never update again.
3. Add the secrets:
   - `Get-Content "$HOME\.tauri\stucky-notes.key" -Raw | gh secret set TAURI_SIGNING_PRIVATE_KEY --repo JHAhmed/stucky-notes`
   - `gh secret set TAURI_SIGNING_PRIVATE_KEY_PASSWORD --repo JHAhmed/stucky-notes`
4. The public key (`stucky-notes.key.pub`) goes in `src-tauri/tauri.conf.json` under `plugins.updater.pubkey`.

## Cutting a release

1. On `main`, set `version` in `package.json` (for example `0.1.1`) and commit.
2. `git tag v0.1.1` and `git push origin main v0.1.1`.
3. The Release workflow tests, builds and signs, then creates a **draft** release.
4. On GitHub, check the draft (installer, `latest.json`), write the notes and click **Publish**. Installed copies find it within 6 hours, or at their next launch.

The tag must match `package.json`, or the workflow stops.

## Installing

Download `Stucky Notes_x.y.z_x64-setup.exe` from the release. Until the app is code-signed, Windows SmartScreen warns about it: choose **More info → Run anyway**.

A dev build (`bun tauri dev`) and an installed copy share the same notes database and the same single-instance lock. Quit the installed copy (tray → Quit) before running the dev build.
```

- [ ] **Step 5: Check and commit**

Clippy will flag nothing yet: the crate is added but not used until Task 3. Run `cargo check` from `src-tauri` to make sure it resolves against Tauri 2.12.7.

```bash
bunx prettier --write docs src-tauri/tauri.conf.json package.json
git add package.json src-tauri docs/releasing.md
git commit -m "One version number, NSIS only, updater key and endpoint"
```

---

### Task 3: The app updates itself

**Tauri concepts:**

- **The updater from Rust.** `app.updater()?.check()` fetches `latest.json` and compares versions. `update.download(…)` fetches and verifies the installer. `update.install(bytes)` starts it and, on Windows, exits the app. The installer then starts the new version.
- **Managed state.** `app.manage(value)` stores one value of a type for the whole app, and `app.state::<T>()` gets it back anywhere. The downloaded update waits there until you click "Restart to update".
- **Changing a tray menu.** `tray.set_menu(...)` swaps the whole menu, so the menu is built by one function that can include the update item.

**Files:**

- Create: `src-tauri/src/updates.rs`
- Modify: `src-tauri/src/tray.rs`, `src-tauri/src/notes.rs`, `src-tauri/src/lib.rs`
- Modify: `src/routes/note/[id]/+page.svelte`

**Interfaces:**

- Produces:
  - `updates::watch(app: &AppHandle)`, `updates::install(app: &AppHandle)`
  - `tray::offer_update(app: &AppHandle, version: &str) -> tauri::Result<()>`
  - `notes::save_all(app: &AppHandle)`, which emits `app:before-exit` and waits 500 ms

- [ ] **Step 1: Save every note before the app exits**

In `src-tauri/src/notes.rs`, add `use tauri::Emitter;` (merge it into the existing `use tauri::{…}`) and:

```rust
/// Asks every note to save now, then gives them a moment to finish. Quit and
/// Restart to update both end the app straight after.
pub fn save_all(app: &AppHandle) {
  if let Err(error) = app.emit("app:before-exit", ()) {
    log::warn!("Couldn't ask the notes to save: {error}");
  }
  std::thread::sleep(std::time::Duration::from_millis(500));
}
```

In the note page's `setUp`, next to the other `listen` calls:

```ts
await listen('app:before-exit', () => {
	saveContent.flush();
	saveGeometry.flush();
});
```

- [ ] **Step 2: Write `src-tauri/src/updates.rs`**

```rust
use std::{sync::Mutex, thread, time::Duration};
use tauri::{AppHandle, Manager};
use tauri_plugin_updater::{Update, UpdaterExt};

/// A downloaded update, waiting for "Restart to update" in the tray.
#[derive(Default)]
struct Pending(Mutex<Option<(Update, Vec<u8>)>>);

const CHECK_EVERY: Duration = Duration::from_secs(6 * 60 * 60);

/// Checks for a new version at launch and every 6 hours. Once one is
/// downloaded, the tray offers it and the checks stop.
pub fn watch(app: &AppHandle) {
  app.manage(Pending::default());
  // Dev builds never update.
  if cfg!(debug_assertions) {
    return;
  }
  let app = app.clone();
  thread::spawn(move || {
    loop {
      match tauri::async_runtime::block_on(fetch(&app)) {
        Ok(true) => return,
        Ok(false) => {}
        // Offline, or GitHub is down: try again next time.
        Err(error) => log::warn!("Couldn't check for updates: {error}"),
      }
      thread::sleep(CHECK_EVERY);
    }
  });
}

/// True once an update is downloaded and offered.
async fn fetch(app: &AppHandle) -> tauri_plugin_updater::Result<bool> {
  let Some(update) = app.updater()?.check().await? else {
    return Ok(false);
  };
  // download() also checks the signature against the key in tauri.conf.json.
  let bytes = update.download(|_, _| {}, || {}).await?;
  let version = update.version.clone();
  if let Ok(mut pending) = app.state::<Pending>().0.lock() {
    *pending = Some((update, bytes));
  }
  if let Err(error) = crate::tray::offer_update(app, &version) {
    log::warn!("Couldn't offer the update: {error}");
  }
  Ok(true)
}

/// "Restart to update": save every note, then run the installer. On Windows
/// the installer closes the app and starts the new version.
pub fn install(app: &AppHandle) {
  let taken = app
    .state::<Pending>()
    .0
    .lock()
    .ok()
    .and_then(|mut pending| pending.take());
  let Some((update, bytes)) = taken else {
    return;
  };
  let app = app.clone();
  thread::spawn(move || {
    crate::notes::save_all(&app);
    if let Err(error) = update.install(bytes) {
      log::warn!("Couldn't install the update: {error}");
    }
  });
}
```

- [ ] **Step 3: The tray menu as a function**

Rewrite `src-tauri/src/tray.rs`:

```rust
use tauri::{
  AppHandle, Emitter, Wry,
  menu::{Menu, MenuEvent, MenuItem, PredefinedMenuItem},
  tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
};

use crate::{app_windows, notes, updates};

/// The icon in the notification area: left-click opens the main window,
/// right-click shows the menu. Settings joins the menu in chunk 8.
pub fn create(app: &AppHandle) -> tauri::Result<()> {
  // One handler for every menu pick, so it survives set_menu below.
  app.on_menu_event(on_pick);

  let mut tray = TrayIconBuilder::with_id("main")
    .tooltip("Stucky Notes")
    .menu(&menu(app, None)?)
    .show_menu_on_left_click(false)
    .on_tray_icon_event(|tray, event| {
      if let TrayIconEvent::Click {
        button: MouseButton::Left,
        button_state: MouseButtonState::Up,
        ..
      } = event
      {
        app_windows::open_main(tray.app_handle());
      }
    });
  if let Some(icon) = app.default_window_icon() {
    tray = tray.icon(icon.clone());
  }
  tray.build(app)?;
  Ok(())
}

/// A downloaded update is ready: put "Restart to update" at the top of the menu.
pub fn offer_update(app: &AppHandle, version: &str) -> tauri::Result<()> {
  if let Some(tray) = app.tray_by_id("main") {
    tray.set_menu(Some(menu(app, Some(version))?))?;
  }
  Ok(())
}

fn menu(app: &AppHandle, update: Option<&str>) -> tauri::Result<Menu<Wry>> {
  let menu = Menu::with_items(
    app,
    &[
      &MenuItem::with_id(app, "new-note", "New note", true, None::<&str>)?,
      &MenuItem::with_id(app, "dashboard", "Dashboard", true, None::<&str>)?,
      &PredefinedMenuItem::separator(app)?,
      &MenuItem::with_id(app, "show-all", "Show all notes", true, None::<&str>)?,
      &MenuItem::with_id(app, "hide-all", "Hide all notes", true, None::<&str>)?,
      &PredefinedMenuItem::separator(app)?,
      &MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?,
    ],
  )?;
  if let Some(version) = update {
    let text = format!("Restart to update to {version}");
    menu.prepend_items(&[
      &MenuItem::with_id(app, "update", text, true, None::<&str>)?,
      &PredefinedMenuItem::separator(app)?,
    ])?;
  }
  Ok(menu)
}

fn on_pick(app: &AppHandle, event: MenuEvent) {
  match event.id.as_ref() {
    "update" => updates::install(app),
    "new-note" => notes::new_note(app),
    "dashboard" => app_windows::open_main(app),
    "show-all" => app_windows::run_chore(app, "show-all"),
    // Each note window hides itself, saving as it goes.
    "hide-all" => {
      if let Err(error) = app.emit("notes:hide-all", ()) {
        log::warn!("Couldn't hide the notes: {error}");
      }
    }
    // Save first, then exit with a code so prevent_exit in lib.rs lets it through.
    "quit" => {
      let app = app.clone();
      std::thread::spawn(move || {
        notes::save_all(&app);
        app.exit(0);
      });
    }
    _ => {}
  }
}
```

If the compiler doesn't find `prepend_items`, use `menu.insert_items(&[…], 0)` instead.

- [ ] **Step 4: Register the plugin and start the watcher**

In `src-tauri/src/lib.rs`:

- `mod updates;`
- After the global-shortcut plugin: `.plugin(tauri_plugin_updater::Builder::new().build())`
- In `setup`, after `monitors::watch(…)`: `updates::watch(app.handle());`

- [ ] **Step 5: Check and commit**

Clippy, `cargo fmt --check`, then the JS checks from Task 1. In `bun tauri dev`:

- The tray menu is unchanged (no update item, since dev builds don't check).
- Type in a note and pick Quit within a second. Relaunch, and the text is there.

```bash
git add src src-tauri
git commit -m "The app checks for updates and offers Restart to update in the tray"
```

---

### Task 4: The release workflow

**GitHub Actions concepts:**

- A **workflow** is a YAML file under `.github/workflows`. It runs on GitHub's machines when its trigger fires, here a pushed tag starting with `v`.
- `permissions: contents: write` lets the workflow's built-in `GITHUB_TOKEN` create releases. Secrets are passed as environment variables and masked in logs.
- `tauri-action` runs `bun tauri build`, creates the release and uploads the installer, its signature and `latest.json`.

**Files:**

- Create: `.github/workflows/release.yml`

- [ ] **Step 1: Write the workflow**

```yaml
name: Release

# Runs when a version tag is pushed: git tag v0.1.1 && git push origin v0.1.1
on:
  push:
    tags: ['v*']

jobs:
  release:
    runs-on: windows-latest
    permissions:
      # Lets GITHUB_TOKEN create the release and upload its files.
      contents: write
    steps:
      - uses: actions/checkout@v7

      - uses: oven-sh/setup-bun@v2

      - uses: dtolnay/rust-toolchain@stable

      # Caches compiled crates between runs; a cold build takes ~10 minutes.
      - uses: Swatinem/rust-cache@v2
        with:
          workspaces: src-tauri

      - run: bun install --frozen-lockfile

      - name: Check the tag matches package.json
        shell: pwsh
        env:
          TAG: ${{ github.ref_name }}
        run: |
          $version = (Get-Content package.json -Raw | ConvertFrom-Json).version
          if ($env:TAG -ne "v$version") {
            throw "Tag $env:TAG doesn't match package.json version $version"
          }

      - run: bun run check
      - run: bun run test

      - uses: tauri-apps/tauri-action@v1
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
          TAURI_SIGNING_PRIVATE_KEY: ${{ secrets.TAURI_SIGNING_PRIVATE_KEY }}
          TAURI_SIGNING_PRIVATE_KEY_PASSWORD: ${{ secrets.TAURI_SIGNING_PRIVATE_KEY_PASSWORD }}
        with:
          tagName: ${{ github.ref_name }}
          releaseName: Stucky Notes ${{ github.ref_name }}
          releaseBody: 'Download the -setup.exe below. Windows SmartScreen will warn: choose More info → Run anyway.'
          # Nobody gets it until it's published on GitHub.
          releaseDraft: true
          updaterJsonPreferNsis: true
```

- [ ] **Step 2: Check and commit**

```powershell
bunx prettier --check .github
```

```bash
git add .github
git commit -m "Release workflow: a version tag builds a signed draft release"
```

---

### Task 5: First release and an update, end to end

Pushing tags and publishing releases are public, so each push waits for your go-ahead.

- [ ] **Step 1: Merge and release v0.1.0**

1. You review the branch. I merge it into `main` and push.
2. I tag `v0.1.0` and push the tag.
3. Watch the run: `gh run watch` (or the Actions tab). Expected: green, and a draft release "Stucky Notes v0.1.0" with `Stucky Notes_0.1.0_x64-setup.exe`, its `.sig` and `latest.json`.
4. You publish the draft.

- [ ] **Step 2: Install it**

1. Quit `bun tauri dev` if it's running.
2. Download and run the setup file (SmartScreen: More info → Run anyway).
3. Checks:
   1. It installs without an admin prompt, and Stucky Notes starts in the tray.
   2. Your existing notes appear (same database as the dev build).
   3. Ctrl+Alt+N works in the installed copy, and the new note comes to the front.
   4. The main window shows the wordmark only, with no dev links.

- [ ] **Step 3: Release v0.1.1 and update to it**

1. I bump `package.json` to `0.1.1` on `main`, commit, tag `v0.1.1` and push both.
2. You publish the draft once it's built.
3. Quit and relaunch the installed copy (or wait up to 6 hours). Checks:
   1. Within a minute of launch, the tray menu starts with "Restart to update to 0.1.1".
   2. Picking it shows the installer's progress bar, and the app comes back by itself.
   3. Your notes are where they were, including text typed just before the update.
   4. Right-click the tray: the update item is gone. In Settings → Apps → Installed apps, Stucky Notes shows 0.1.1.

- [ ] **Step 4: Desktop notes in the installed copy**

1. With a maximised app in front, click a desktop note's visible edge, or use Ctrl+Alt+N: the note is in front while focused.
2. Click the other app: the note sinks behind it.
3. Pin a note on top, then unpin it while it's focused: it stays in front until you click away.

Write the results down. Fix any failure before Task 6.

---

### Task 6: Record the results

**Files:**

- Modify: `docs/superpowers/plans/2026-11-27-phase-1-roadmap.md`
- Modify: `docs/wayfinder/tickets/updater-hosting.md`, `docs/wayfinder/tickets/window-layers.md`
- Modify: `DESIGN.md`
- Modify: `README.md`

- [ ] **Step 1: Roadmap**

Start row 6's "Done when" cell with `**Done.**`.

- [ ] **Step 2: Tickets**

At the end of the Resolution in `updater-hosting.md`:

```markdown
- **How it runs** (decided 2026-11-28, chunk 6): a `v*` tag builds a **draft** release that the author publishes by hand. The app checks at launch and every 6 hours, downloads in the background, and offers "Restart to update to x.y.z" in the tray. NSIS only, per-user install. The version lives in `package.json`. See docs/releasing.md.
```

At the end of the Resolution in `window-layers.md`:

```markdown
- **Desktop notes come forward while focused** (decided 2026-11-28, chunk 6): a desktop note drops its "on bottom" flag while it has focus and sinks again when it loses it. New notes and notes opened on purpose take focus, so they appear in front. Still two modes, no third button.
```

- [ ] **Step 3: DESIGN.md**

After the "Layer mode" line in DESIGN.md, add: "An on-desktop note comes in front of other apps while it has focus, and sinks under everything again when it loses focus."

- [ ] **Step 4: README**

Add an "Install" section near the top of `README.md`: "Download the newest `-setup.exe` from [Releases](https://github.com/JHAhmed/stucky-notes/releases). Windows SmartScreen will warn until the app is code-signed: choose More info → Run anyway. The app updates itself from then on."

- [ ] **Step 5: Format and commit**

```bash
bunx prettier --write docs DESIGN.md README.md
git add docs DESIGN.md README.md
git commit -m "Chunk 6 done; record releases, updates and desktop notes coming forward"
```
