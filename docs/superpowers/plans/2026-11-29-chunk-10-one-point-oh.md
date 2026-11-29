# Chunk 10: 1.0, implementation plan

> **For agentic workers:** built step by step in-session (the author's preference), one task at a time. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship Phase 1 as Stucky Notes 1.0.0. First, tidy what an installed copy shows (the program's name and description) and fix the Dashboard opening twice. Then spike notes surviving Show Desktop (Win+D). Then release 1.0.0, and prove with 1.0.1 that an installed copy updates itself.

**Architecture:** The polish is two small Rust changes. The Win+D spike follows Rainmeter's approach (docs/research/show-desktop.md §2A):

- Note windows can't be minimised, so Win+D can't minimise them. On-top notes then survive on their own.
- A watcher spots the moment Windows raises the desktop and lifts desktop notes above it until it's lowered again.
- The notes stay ordinary windows of our app. They are never moved into Explorer's desktop windows.

The release reuses chunk 6's workflow unchanged.

**Tech stack:** Tauri 2.12, the `windows` crate 0.62 (Win32 window and z-order calls), GitHub Actions with `tauri-action`.

**Spec:** [Phase 1 Roadmap, The road to 1.0](2026-11-27-phase-1-roadmap.md#the-road-to-10-decided-2026-11-29), [Should desktop notes survive Win+D?](../../wayfinder/tickets/desktop-notes-survive-win-d.md), docs/research/show-desktop.md, docs/releasing.md, and chunk 6's plan for the release checks it never ran ([Task 5 and 6](2026-11-28-chunk-6-releases.md)).

## Decisions (2026-11-29)

- **Order:** polish, then the Win+D spike, then the release. The spike comes last so 1.0 isn't held up by everything else.
- **Win+D goes before 1.0 now.** The ticket said "first item after Phase 1". The author uses Win+D all the time and says most of the app's point is lost without it, so it's tried first. If it can't be made solid, 1.0 ships without it and the ticket says why.
- **Never reparent into WorkerW or Progman** (the ticket's rule stands). The spike only changes z-order and the minimise box.
- **The spike is throwaway** until the author has tried it. What ships, and whether it sits behind a setting, is decided after the try (Task 4).

## Global constraints

- Run cargo in PowerShell after the PATH refresh. Rust is indented 2 spaces.
- Checks before every commit: `bun run check`, `bunx eslint .`, `bunx prettier --check src`, `bun run test`, and in `src-tauri`, `cargo clippy --all-targets -- -D warnings` and `cargo fmt --check`.
- Tag pushes and publishing releases are public: each one waits for the author's go-ahead. Never touch the signing key.
- Python edits write with `newline=''` (the repo stores LF).
- Explain each new Tauri or Win32 idea in the hand-over.
- Commits end with the `Co-Authored-By` line.

## Ideas in this chunk

- **What an installed program is called.** Cargo's package name becomes the `.exe` name. Its `description` becomes the file description that Task Manager and the "Startup apps" list show. Both still say `app` and "A Tauri App" from the scaffold. The installer's name and the Start menu entry come from `productName` in `tauri.conf.json`, which is already right.
- **Z-order** is the stack of top-level windows Windows keeps, top to bottom. "Always on top" windows sit in a band above the rest. Our desktop notes ask to stay at the bottom of the normal band. Show Desktop minimises every window that has a minimise box. Then it raises the desktop's icon window above the other normal windows, which covers anything left at the bottom.
- **Seeing Show Desktop.** Windows has no event or flag for it. Rainmeter keeps an invisible helper window pinned to the very bottom of the stack. Normally the desktop sits below the helper. If the helper ever comes out below the desktop, the desktop has been raised.

## File map

| File                                           | What changes                                                     |
| ---------------------------------------------- | ---------------------------------------------------------------- |
| `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock` | Package `stucky-notes`, lib `stucky_notes_lib`, description etc. |
| `src-tauri/src/main.rs`                        | `stucky_notes_lib::run()`                                        |
| `src-tauri/src/app_windows.rs`                 | `open_main` builds the window once, however fast it's asked      |
| `src-tauri/src/notes.rs` (spike)               | Note windows can't be minimised                                  |
| `src-tauri/src/show_desktop.rs` (spike, new)   | The helper window and the watcher                                |
| `package.json`, `src-tauri/Cargo.toml`         | Version 1.0.0, then 1.0.1                                        |
| Roadmap, tickets, DESIGN.md, README, memory    | What shipped                                                     |

---

### Task 1: The program's name and description

**Files:**

- Modify: `src-tauri/Cargo.toml`, `src-tauri/src/main.rs` (and `Cargo.lock`, which cargo rewrites)

- [ ] **Step 1: Rename**

`src-tauri/Cargo.toml`:

```toml
[package]
name = "stucky-notes"
version = "0.1.0"
description = "Sticky notes for your Windows desktop"
authors = ["JHAhmed"]
license = "GPL-3.0-only"
repository = "https://github.com/JHAhmed/stucky-notes"
```

and in `[lib]`: `name = "stucky_notes_lib"`.

`src-tauri/src/main.rs`: `stucky_notes_lib::run();`

- [ ] **Step 2: Build and look**

Run: `cargo clippy --all-targets -- -D warnings`, `cargo test` (PowerShell, `src-tauri`).
Expected: clean. `target/debug/stucky-notes.exe` exists.

Quit the old dev app first, since it locks `app.exe`. Then run `bun tauri dev`, open Task Manager → Details and find `stucky-notes.exe`. Its description says "Sticky notes for your Windows desktop".

**Watch for:** if you turned on Start with Windows in a dev build, Windows' startup entry still points at `target/debug/app.exe`. Turn the switch off and on again in Settings to re-point it. Installed copies register their own path, so 1.0 is unaffected. No installed copy exists yet (v0.1.0 was never published), so no updater has to find the old name.

- [ ] **Step 3: Commit**

```bash
git add src-tauri/Cargo.toml src-tauri/Cargo.lock src-tauri/src/main.rs
git commit -m "Name the program stucky-notes, with a real description, author and repository"
```

---

### Task 2: The Dashboard opens once, however fast you ask

**Files:**

- Modify: `src-tauri/src/app_windows.rs`

**The bug:** `open_main` checks whether a `main` window exists, then builds it on a background task. Two clicks close together (tray, then the single-instance relaunch, say) both find no window and both start building. The second build fails and logs "a webview with label `main` already exists".

- [ ] **Step 1: Remember that it's being built**

At the top of `app_windows.rs`:

```rust
use std::sync::atomic::{AtomicBool, Ordering};

/// True while the main window is being built, so a second open in that
/// moment doesn't build another (the first one shows itself).
static BUILDING_MAIN: AtomicBool = AtomicBool::new(false);
```

In `open_main`, after the `if let Some(window) = app.get_webview_window("main") { ... return; }` block:

```rust
  if BUILDING_MAIN.swap(true, Ordering::SeqCst) {
    return;
  }
```

Inside the spawned task, straight after `.build();`:

```rust
    BUILDING_MAIN.store(false, Ordering::SeqCst);
```

A view asked for in that moment (the tray's Settings) still lands: it's saved in `PendingView`, which the new window takes as it loads.

- [ ] **Step 2: Try it**

In `bun tauri dev`, with the Dashboard closed, double-click the tray icon quickly, then click it twice more.
Expected: one Dashboard, and no "already exists" line in the terminal.

- [ ] **Step 3: Checks and commit**

```bash
git add src-tauri/src/app_windows.rs
git commit -m "Dashboard: build the window once when asked twice quickly"
```

Then the author reviews Tasks 1 and 2.

---

### Task 3: Spike, notes survive Win+D

Throwaway, on its own branch `spike-win-d` from the chunk branch. Two steps, each tried by the author before the next.

- [ ] **Step 1: Check the tao fix**

docs/research/show-desktop.md §1: Win+D could leave a "ghost" window that tao lost track of, fixed by tao PR #1419 (merged 2026-11-25). We're on tao 0.37.3. Read tao's CHANGELOG for that version (`~/.cargo/registry/src/*/tao-0.37.3/CHANGELOG.md`) and note whether it includes "sync minimized state on WM_SIZE". Non-minimisable notes (Step 2) avoid the bug either way, but the Dashboard and welcome window can still be minimised.

- [ ] **Step 2: Notes can't be minimised**

`src-tauri/src/notes.rs`, in `build_note_window`, after `.maximizable(false)`:

```rust
    // Win+D minimises every window with a minimise box. Notes have no
    // minimise button anyway, so take the box away and Win+D leaves them be.
    .minimizable(false)
```

The author tries Win+D in `bun tauri dev`:

1. **On-top notes** (pinned): expected to stay visible, per the Tauri maintainer's test in tauri#14461.
2. **Desktop notes:** expected to be covered by the desktop, but not minimised. Win+D again brings them back with everything else.
3. Nothing else changes: drag, resize, the header buttons, Alt+Tab still hides them.

- [ ] **Step 3: Lift desktop notes while the desktop is raised**

Add `"Win32_Graphics_Gdi"` to the `windows` crate's features only if the compiler asks for it. `FindWindowW`, `FindWindowExW`, `GetWindow`, `SetWindowPos`, `CreateWindowExW`, `GetWindowLongPtrW` and `PeekMessageW` are all in `Win32_UI_WindowsAndMessaging`.

`src-tauri/src/show_desktop.rs`, a sketch to make work, not final code:

```rust
//! Spike: keep notes visible through Show Desktop (Win+D), Rainmeter-style.
//! See docs/research/show-desktop.md §2A.
use std::{thread, time::Duration};
use tauri::{AppHandle, Manager};
use windows::Win32::Foundation::HWND;
use windows::Win32::UI::WindowsAndMessaging::*;
use windows::core::w;

/// The top-level window that holds the desktop icons: Progman on Windows 11
/// 24H2 and later, a WorkerW before that.
unsafe fn icon_host() -> Option<HWND> {
  let progman = FindWindowW(w!("Progman"), None).ok()?;
  if FindWindowExW(Some(progman), None, w!("SHELLDLL_DefView"), None).is_ok() {
    return Some(progman);
  }
  let mut worker = None;
  loop {
    let next = FindWindowExW(None, worker, w!("WorkerW"), None).ok()?;
    if FindWindowExW(Some(next), None, w!("SHELLDLL_DefView"), None).is_ok() {
      return Some(next);
    }
    worker = Some(next);
  }
}

/// The desktop is raised when our bottom-pinned helper comes out below it.
unsafe fn desktop_raised(helper: HWND) -> bool {
  let Some(host) = icon_host() else { return false };
  let mut next = GetWindow(host, GW_HWNDNEXT).ok();
  while let Some(window) = next {
    if window == helper {
      return true;
    }
    next = GetWindow(window, GW_HWNDNEXT).ok();
  }
  false
}

pub fn watch(app: AppHandle) {
  thread::spawn(move || unsafe {
    // A hidden "Static" window (a built-in class, so nothing to register).
    // It lives on this thread, which pumps its messages below.
    let helper = CreateWindowExW(
      WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE, w!("Static"), None, WS_POPUP,
      0, 0, 0, 0, None, None, None, None,
    ).expect("helper window");
    let mut lifted = false;
    loop {
      let _ = SetWindowPos(helper, Some(HWND_BOTTOM), 0, 0, 0, 0,
        SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
      let mut msg = MSG::default();
      while PeekMessageW(&mut msg, None, 0, 0, PM_REMOVE).as_bool() {
        let _ = TranslateMessage(&msg);
        DispatchMessageW(&msg);
      }
      let raised = desktop_raised(helper);
      if raised != lifted {
        lifted = raised;
        lift_desktop_notes(&app, raised);
      }
      thread::sleep(Duration::from_millis(if raised { 100 } else { 250 }));
    }
  });
}

/// Desktop notes go above the raised desktop (on top), then back to the
/// bottom. For the spike, "desktop note" = a visible note window that isn't
/// already on top.
fn lift_desktop_notes(app: &AppHandle, lift: bool) {
  for (label, window) in app.webview_windows() {
    if !label.starts_with("note-") || !window.is_visible().unwrap_or(false) {
      continue;
    }
    // Track which ones we lifted (a Mutex<HashSet<String>>), so lowering
    // only touches those and leaves pinned notes on top.
    // lift:  set_always_on_bottom(false), then set_always_on_top(true)
    // lower: set_always_on_top(false), then set_always_on_bottom(true)
  }
}
```

Start it from `setup` in `lib.rs` (`#[cfg(windows)] show_desktop::watch(app.handle().clone());`), next to `monitors::watch`. Finding out whether a note is already on top: `GetWindowLongPtrW(hwnd, GWL_EXSTYLE)` has `WS_EX_TOPMOST`. Get the `HWND` with `window.hwnd()`.

The author tries it:

1. Win+D with desktop notes out: they stay visible, above the desktop. Pinned notes stay too.
2. Win+D again, or clicking an app on the taskbar: everything comes back, and desktop notes sink under the apps again.
3. Clicking and typing in a note while the desktop is raised works.
4. Hovering the far right of the taskbar (Peek) is a separate feature: note what happens. Excluding notes from Peek is `DWMWA_EXCLUDED_FROM_PEEK`, if wanted.
5. A note's own focus rise (`set_note_raised`) still works after a few Win+D rounds.
6. Task Manager: CPU of the app stays near 0% at idle.

- [ ] **Step 4: Record the outcome**

Write a "Spike outcome (2026-11-xx)" section at the end of docs/research/show-desktop.md: what worked, what didn't, the Windows build (`winver`). Keep the spike branch until Task 4 is decided.

---

### Task 4: Ship Win+D, or file it

Decided with the author from Task 3's outcome.

- **If it works:** rebuild it cleanly on the chunk branch, not by merging the spike. Ask first: always on, or a Settings switch (the ticket said "behind a setting"), and its default. Then:
  - `minimizable(false)` in `build_note_window`.
  - `show_desktop.rs`: the watcher, with errors logged instead of `expect`.
  - Layers come from what `set_note_layer` was told, kept in a managed `Mutex<HashMap<String, bool>>`, not guessed from `WS_EX_TOPMOST`.
  - If a setting: `surviveShowDesktop` in `Settings`, a Switch in Settings → General, and Rust reads it like the theme.
  - Delete the spike branch.
- **If it doesn't:** keep only `minimizable(false)` if Step 2 showed it's harmless (pinned notes survive Win+D). Record why in the ticket and the research file. Delete the spike branch.

---

### Task 5: Release 1.0.0

Pushing the tag and publishing are public: each waits for the author's go-ahead.

- [ ] **Step 1: Merge chunk 10 and bump**

1. The author reviews; merge the chunk branch into `main` and push.
2. On `main`, set `version` to `1.0.0` in `package.json`, and `version = "1.0.0"` in `src-tauri/Cargo.toml` to match. Commit "Version 1.0.0".

- [ ] **Step 2: Tag and build** (with the go-ahead)

1. `git tag v1.0.0` and `git push origin main v1.0.0`.
2. `gh run watch`. Expected: green, and a draft release "Stucky Notes v1.0.0" with `Stucky Notes_1.0.0_x64-setup.exe`, its `.sig` and `latest.json`.

- [ ] **Step 3: The author publishes and installs**

1. Quit `bun tauri dev`.
2. Publish the draft on GitHub. Download the setup file and run it (SmartScreen: More info → Run anyway).
3. Checks (chunk 6's, plus what came after):
   1. It installs without an admin prompt, and Stucky Notes starts in the tray.
   2. Your notes appear (same database as the dev build). No welcome window, since your PC is already welcomed.
   3. The hotkey makes a note, which comes to the front.
   4. The Dashboard shows no dev links. Settings, export, backup and restore work.
   5. Desktop notes: in front while focused, sink when you click another app. Pin and unpin work.
   6. Win+D behaves as Task 4 left it.
   7. Start with Windows: turn it on, restart Windows, and the installed copy starts.

---

### Task 6: Release 1.0.1 and update to it

- [ ] **Step 1: Bump, tag, build** (with the go-ahead)

On `main`: version `1.0.1` in both files, commit, `git tag v1.0.1`, `git push origin main v1.0.1`, and watch the run.

- [ ] **Step 2: The author publishes, then updates**

1. Publish the draft.
2. Quit and relaunch the installed copy. Checks:
   1. Within a minute, the tray menu starts with "Restart to update to 1.0.1".
   2. Picking it shows the installer's progress bar, and the app comes back by itself.
   3. Your notes are where they were, including text typed just before the update.
   4. The update item is gone from the tray. Settings → Apps → Installed apps shows 1.0.1.

Fix any failure before Task 7.

---

### Task 7: Record everything

- [ ] **Step 1: Chunk 6's leftovers** (from its Task 6)

- Roadmap row 6: starts `**Done.**`.
- `updater-hosting.md`, end of Resolution:

```markdown
- **How it runs** (decided 2026-11-28, chunk 6): a `v*` tag builds a **draft** release that the author publishes by hand. The app checks at launch and every 6 hours, downloads in the background, and offers "Restart to update to x.y.z" in the tray. NSIS only, per-user install. The version lives in `package.json`. See docs/releasing.md.
```

- `window-layers.md`, end of Resolution:

```markdown
- **Desktop notes come forward while focused** (decided 2026-11-28, chunk 6): a desktop note drops its "on bottom" flag while it has focus and sinks again when it loses it. New notes and notes opened on purpose take focus, so they appear in front. Still two modes, no third button.
```

- DESIGN.md, after the "Layer mode" line: "An on-desktop note comes in front of other apps while it has focus, and sinks under everything again when it loses focus."
- README: check the feature list matches 1.0, and the Install section names the 1.0 setup file.

- [ ] **Step 2: Chunk 10**

- Roadmap row 10: `**Done.**` with what shipped. A line under "The road to 1.0" saying 1.0.0 is out.
- `desktop-notes-survive-win-d.md`: an Outcome section (shipped, behind which setting, or filed and why).
- The `win-d-must-survive` memory: update it with the outcome.

- [ ] **Step 3: Format and commit**

```bash
bunx prettier --write docs DESIGN.md README.md
git add docs DESIGN.md README.md
git commit -m "1.0 is out; record releases, updates and Win+D"
git push origin main
```
