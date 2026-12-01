# 2A chunk 4: the Win+D watcher, implementation plan

> Built step by step in-session, one task at a time. Each change gets a test that fails first.

**Goal:** The Win+D watcher stops doing work it doesn't need to: it stops reading the settings store four times a second, stops walking the z-order with no limit, and stops working while the setting is off. The part a Windows update would break (finding the desktop and deciding it's raised) gets tests against a fake z-order. To the user nothing changes, and Win+D works exactly as before.

**Spec:** [the Phase 2 roadmap](2026-12-01-phase-2-roadmap.md), 2A chunk 4. Backlog rows C-24 and T-05. The audit's write-up is [C-24 in audit 02](../../../audit/02-code-and-bugs.md#c-24-low-the-wind-watcher-does-a-store-lookup-and-an-unbounded-z-order-walk-4-times-a-second-forever).

**⚠ A note-window chunk, and the riskiest kind:** this is the code that keeps notes on screen through Win+D. Run the Win+D checklist after it: steps 1 and 5–8 of [audit 03's list](../../../audit/03-qol-polish-and-roadmap.md#wind-regression-checklist), and the Win+D-twice sequence (use a note, Win+D, Win+D again, switch app, Win+D), with `scripts/win-d-probe.ps1` running. The owner does the restore step. Steps 2–4 stay out (audit/DECISIONS.md, T-01).

**Not in this chunk:**

- Changing how Win+D is detected or how notes are lifted. The detection logic moves into testable functions, but what it decides stays the same, line for line.
- The timings (250 ms idle, 100 ms while raised, 10 ms bursts). The audit suggests 500 ms idle as optional. It's left alone: it's what Rainmeter uses, and the gain is small next to the risk.

## Where things stand (checked 2026-12-01)

- **The watcher** is `show_desktop::watcher::watch` (`src-tauri/src/show_desktop.rs:177`), started from `lib.rs` setup. Its own thread keeps a hidden helper window pinned to `HWND_BOTTOM`, and an `EVENT_SYSTEM_FOREGROUND` hook sets `FOREGROUND_CHANGED` so the next look comes in 10 ms. Each tick it:
  1. pins the helper to the bottom and pumps its messages;
  2. reads `surviveShowDesktop` through `settings::get` (`show_desktop.rs:244`), which goes through `app.store()` (path resolution plus two locks), 4 to 100 times a second, forever;
  3. finds the icon host (`icon_host`, line 138): `Progman` if it holds `SHELLDLL_DefView` (Windows 11 24H2 and later), or else the `WorkerW` that does;
  4. calls the desktop raised when the helper comes after the host in the z-order (`is_behind`, line 157). The walk follows `GW_HWNDNEXT` with no cap, and MSDN warns such loops can spin when windows are destroyed mid-walk;
  5. if that changed, lifts or drops the desktop notes; while raised, lifts any desktop note that lost "on top".
- **While the setting is off**, steps 1, 3 and 4 still run every tick. Only the result is thrown away.
- **The setting** is saved only through `saveSetting` in `src/lib/settings.ts`, which then emits `settings:changed` with `{ surviveShowDesktop: … }`. Nothing in Rust listens to that event yet. A missing key means on.
- **Tests:** two Rust tests for `ShowDesktop`'s bookkeeping. Nothing tests the detection: `icon_host`, `is_behind` and the tick are Win32 calls inside the thread's loop.

## Decisions

Settled by the audit and roadmap, so nothing to ask:

- The setting is **cached in an `AtomicBool`**, set at launch from the store and updated from `settings:changed`.
- The z-order walk is **capped at 4096 steps**. A walk that hits the cap counts as "not raised".
- **While the setting is off, the watcher does no Win32 work**: no pinning, no `FindWindow`, no walk. It still wakes every 250 ms to read the flag, which is one atomic load.

Mine, small enough to state rather than ask:

- **The pure logic goes in a new file**, `src-tauri/src/show_desktop/detect.rs`, outside `cfg(windows)`, so its tests run in every CI job and it doesn't need the `windows` crate. It works on any window handle type (`Copy + Eq`) through closures; the watcher passes Win32 calls, and the tests pass a `Vec`.
- **Turning the setting off while the desktop is raised** drops the notes on the next tick, as it does today (the tick sees "not raised" and moves them back).
- **One log line when the setting changes** ("Show Desktop: watching" or "Show Desktop: off"), so the dev log shows the cache following the toggle.
- The Rust listener uses `listen_any`, since the page's `emit` goes to every target.

## Architecture

- `src-tauri/src/show_desktop/detect.rs` (new, `#[cfg_attr(not(windows), allow(dead_code))]` where the watcher is the only caller):
  - `pub const MAX_WALK: usize = 4096;`
  - `pub fn is_behind<W: Copy + Eq>(lower: W, upper: W, next: impl Fn(W) -> Option<W>) -> bool`: walks from `upper` and stops at `lower`, at the end, or after `MAX_WALK` steps.
  - `pub fn icon_host<W: Copy>(progman: Option<W>, workers: impl IntoIterator<Item = W>, holds_icons: impl Fn(W) -> bool) -> Option<W>`: `Progman` if it holds the icons, or else the first worker that does.
  - `pub struct Tick { pub raised: bool, pub burst: u32 }` (`Default`), and `pub enum Move { None, Notes(bool), Relift }`.
  - `pub fn tick(prev: Tick, enabled: bool, foreground_changed: bool, raised_now: impl FnOnce() -> bool) -> (Tick, Move, u32)`: the loop's decision. It returns the next state, what to do with the desktop notes, and how long to wait. It never calls `raised_now` when `enabled` is false, so "off does no work" is a test.
  - `pub fn survive_setting(payload: &str) -> Option<bool>`: reads `surviveShowDesktop` from a `settings:changed` payload, or `None` when the change is about something else.
  - The timing constants (`IDLE`, `RAISED`, `BURST`, `BURST_TICKS`) move here from the watcher.
- `src-tauri/src/show_desktop.rs`:
  - `ShowDesktop` gains `enabled: AtomicBool` next to its `Mutex<Layers>`, with `ShowDesktop::new(enabled: bool)`, `set_enabled(&self, on: bool) -> bool` (true when it changed, for the log line) and `is_enabled(&self)`. `Default` goes, since the starting value comes from the store.
  - The watcher's `icon_host` and `is_behind` become thin wrappers that pass `FindWindowExW` and `GetWindow(…, GW_HWNDNEXT)` to the functions in `detect`. The `WorkerW` iterator stops when `FindWindowExW` finds no more.
  - The loop: read `is_enabled()`; pin the helper only when enabled; pump messages always (the hook needs it); call `detect::tick`; act on its `Move` exactly as today.
- `src-tauri/src/lib.rs`: `app.manage(ShowDesktop::new(saved))`, where `saved` is `settings::get(app, "surviveShowDesktop")` as a bool, defaulting to true. Then `app.listen_any("settings:changed", …)` calls `survive_setting` on the payload and `set_enabled`, logging when it changed.

## Tasks

- [x] **T-05: the detection, behind a fake z-order.** Failing tests first, in `detect.rs`, with `u32` handles and a `Vec` as the stack (front = top):
  - `is_behind`: `[app, helper, host]` isn't raised; `[app, host, helper]` and `[host, app, helper]` are; a helper missing from the stack (destroyed mid-walk) isn't; a `next` that loops forever stops after `MAX_WALK` steps and isn't raised.
  - `icon_host`: Progman holding the icons gives Progman (24H2 and later); Progman without them and the second of three workers holding them gives that worker (before 24H2); nothing holding them gives `None`; no Progman gives `None`.
  - Then `detect.rs` with both functions, and the watcher calls them instead of its own loops. `cargo test`, and the dev build still lifts notes on Win+D.
- [x] **The tick as a function.** Failing tests first:
  - Idle and nothing raised: no move, 250 ms.
  - A foreground change starts a burst: 15 ticks of 10 ms, then back to 250.
  - The desktop rises: `Notes(true)` on that tick, then `Relift` on each later tick while raised, 100 ms apart.
  - It drops: `Notes(false)`.
  - Off: `raised_now` is never called, no burst starts, 250 ms. Off while raised: `Notes(false)` once, then nothing.
  - Then `tick` in `detect.rs`, and the loop uses it. The helper is pinned only while enabled.
- [x] **C-24: the setting is cached.** Failing tests first:
  - `survive_setting`: `{"surviveShowDesktop":false}` gives `Some(false)`; `{"theme":"dark"}` gives `None`; a payload that isn't JSON gives `None`.
  - `ShowDesktop`: `new(false)` starts off; `set_enabled` reports a change only when the value changes.
  - Then `enabled` in `ShowDesktop`, the launch value in `lib.rs`, the `listen_any` listener and its log line. The loop reads the flag instead of the store.
  - In the dev build: turn "Keep notes on screen with Win+D" off and on in Settings. The log says "off" then "watching", and Win+D hides, then keeps, the desktop notes.
- [x] **Checks and Win+D.**
  - `bun run check`, lint, `bun run test`, `cargo fmt --check`, `cargo clippy --all-targets -D warnings`, `cargo test`.
  - Measure the app's idle CPU in the dev build before and after, with the setting on and off (`TotalProcessorTime` per thread over 90 s).
  - The dev log shows no "wasn't on top" storm and no warnings while idle.
  - The Win+D checklist above, with the owner, with the probe running.
  - Then push, CI green, merge into `1.2` locally, push `1.2`.

## Results (2026-12-01)

**Idle CPU**, dev (unoptimised) build, nothing happening, measured per thread over 90 s. Windows counts thread time in 15.6 ms steps, so these are rough. The watcher thread is nearly all of the app's idle CPU.

|             | Before                                                      | After                         |
| ----------- | ----------------------------------------------------------- | ----------------------------- |
| Setting on  | 219 ms (0.24% of one core)                                  | 109 ms (0.12%)                |
| Setting off | about the same as on: it did all the work and threw it away | 0 ms (under one 15.6 ms step) |

Reading the settings store was about half of each look. A release build is optimised, so its numbers are lower still. The watcher still wakes 4 times a second while the setting is on: Windows doesn't announce Show Desktop, so looking is the only way to see it (docs/research/show-desktop.md).

- **The cache:** turning the setting off and on in Settings logs "Show Desktop: off" and "Show Desktop: watching". No warnings or errors.
- **Win+D checklist** (steps 1 and 5–8, and the Win+D-twice sequence): passed, run by the owner on the dev build. The log shows the watcher lifting notes that lost their place on top while the desktop was raised (five "wasn't on top" lines), as in chunk 3's run, and no errors. The probe wasn't running.
