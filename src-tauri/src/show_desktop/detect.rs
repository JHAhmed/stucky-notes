// The watcher's decisions, apart from Win32 so they can be tested against a
// fake z-order (T-05). This is the part a Windows update would break: 24H2
// moved the desktop icons from a WorkerW into Progman, and Rainmeter lost
// Win+D for ten months over it. The watcher (show_desktop.rs) passes in the
// real calls; the tests pass a list.

// Only the Windows watcher calls these; the tests run everywhere.
#![cfg_attr(not(windows), allow(dead_code))]

/// The most windows a z-order walk visits. A desktop has a few hundred; MSDN
/// warns a GW_HWNDNEXT loop can spin when windows are destroyed mid-walk.
pub const MAX_WALK: usize = 4096;

/// True when `lower` comes after `upper` in the stack (is behind it). `next`
/// is the window below a window. A walk that runs out, or past MAX_WALK
/// steps, says no.
pub fn is_behind<W: Copy + Eq>(lower: W, upper: W, next: impl Fn(W) -> Option<W>) -> bool {
  let mut window = upper;
  for _ in 0..MAX_WALK {
    match next(window) {
      Some(below) if below == lower => return true,
      Some(below) => window = below,
      None => return false,
    }
  }
  false
}

/// The top-level window that holds the desktop icons: Progman itself on
/// Windows 11 24H2 and later, a WorkerW before that. `workers` is looked
/// through only as far as needed.
pub fn icon_host<W: Copy>(
  progman: Option<W>,
  workers: impl IntoIterator<Item = W>,
  holds_icons: impl Fn(W) -> bool,
) -> Option<W> {
  let progman = progman?;
  if holds_icons(progman) {
    return Some(progman);
  }
  workers.into_iter().find(|&worker| holds_icons(worker))
}

/// "Keep notes on screen with Win+D" from a `settings:changed` payload
/// (src/lib/settings.ts), or None when the change is about something else.
pub fn survive_setting(payload: &str) -> Option<bool> {
  let changes: serde_json::Value = serde_json::from_str(payload).ok()?;
  changes.get("surviveShowDesktop")?.as_bool()
}

// How often to look, in milliseconds: rarely while nothing happens, often
// while the desktop is raised, and very often just after the foreground
// changes, since the desktop rises a few milliseconds after it takes focus.
pub const IDLE: u32 = 250;
pub const RAISED: u32 = 100;
pub const BURST: u32 = 10;
pub const BURST_TICKS: u32 = 15;

/// What the watcher carries from one look to the next.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Tick {
  /// Whether Show Desktop had the desktop raised at the last look.
  pub raised: bool,
  /// Fast looks left after a foreground change.
  pub burst: u32,
}

/// What to do with the desktop notes after a look.
#[derive(Debug, PartialEq)]
pub enum Move {
  Nothing,
  /// The desktop rose (true) or dropped (false): put every desktop note on
  /// top, or back under everything.
  Notes(bool),
  /// It's still raised: lift any desktop note that lost its place on top
  /// since (Windows restoring its stacking order, say). Not on the look that
  /// moved them, since the main thread hasn't done that yet.
  Relift,
}

/// One look: the next state, what to move, and how long to wait. While the
/// setting is off it never calls `raised_now`, starts no burst, and counts
/// the desktop as not raised, so notes that were up come down once.
pub fn tick(
  prev: Tick,
  enabled: bool,
  foreground_changed: bool,
  raised_now: impl FnOnce() -> bool,
) -> (Tick, Move, u32) {
  let mut burst = match (enabled, foreground_changed) {
    (false, _) => 0,
    (true, true) => BURST_TICKS,
    (true, false) => prev.burst,
  };
  let raised = enabled && raised_now();
  let action = if raised != prev.raised {
    Move::Notes(raised)
  } else if raised {
    Move::Relift
  } else {
    Move::Nothing
  };
  let wait = if burst > 0 {
    burst -= 1;
    BURST
  } else if raised {
    RAISED
  } else {
    IDLE
  };
  (Tick { raised, burst }, action, wait)
}

#[cfg(test)]
mod tests {
  use super::*;
  use std::cell::Cell;

  const APP: u32 = 1;
  const HELPER: u32 = 2;
  const HOST: u32 = 3;

  /// A z-order from top to bottom, as GetWindow(GW_HWNDNEXT) walks it.
  fn below(stack: &[u32]) -> impl Fn(u32) -> Option<u32> + '_ {
    move |window| {
      let at = stack.iter().position(|&w| w == window)?;
      stack.get(at + 1).copied()
    }
  }

  #[test]
  fn the_desktop_is_raised_when_the_helper_is_behind_it() {
    // Normally the helper, pinned to the bottom, sits above the desktop.
    assert!(!is_behind(HELPER, HOST, below(&[APP, HELPER, HOST])));
    // Show Desktop lifts the desktop over it, right above or higher still.
    assert!(is_behind(HELPER, HOST, below(&[APP, HOST, HELPER])));
    assert!(is_behind(HELPER, HOST, below(&[HOST, APP, HELPER])));
  }

  #[test]
  fn a_helper_missing_from_the_walk_isnt_raised() {
    // Windows destroyed mid-walk can end the chain early.
    assert!(!is_behind(HELPER, HOST, below(&[APP, HOST, 4, 5])));
  }

  #[test]
  fn a_walk_that_loops_gives_up() {
    let steps = Cell::new(0);
    let looping = |window: u32| {
      steps.set(steps.get() + 1);
      Some(if window == 4 { 5 } else { 4 })
    };
    assert!(!is_behind(HELPER, HOST, looping));
    assert_eq!(steps.get(), MAX_WALK);
  }

  const PROGMAN: u32 = 10;

  #[test]
  fn the_icons_are_in_progman_on_24h2_and_later() {
    let host = icon_host(Some(PROGMAN), [20, 21], |w| w == PROGMAN);
    assert_eq!(host, Some(PROGMAN));
  }

  #[test]
  fn before_24h2_they_are_in_a_workerw() {
    let looked_at = Cell::new(0);
    let workers = [20, 21, 22]
      .into_iter()
      .inspect(|_| looked_at.set(looked_at.get() + 1));
    assert_eq!(icon_host(Some(PROGMAN), workers, |w| w == 21), Some(21));
    // It stops at the one that has them.
    assert_eq!(looked_at.get(), 2);
  }

  /// The desktop as the tick sees it; panics if the tick looks while off.
  fn never() -> bool {
    panic!("looked at the desktop while the setting is off")
  }

  #[test]
  fn idle_it_looks_every_250_ms() {
    let (next, action, wait) = tick(Tick::default(), true, false, || false);
    assert_eq!((next, action, wait), (Tick::default(), Move::Nothing, IDLE));
    assert_eq!(IDLE, 250);
  }

  #[test]
  fn a_foreground_change_looks_every_10_ms_for_15_ticks() {
    let (mut state, _, wait) = tick(Tick::default(), true, true, || false);
    let mut waits = vec![wait];
    for _ in 0..15 {
      let (next, _, wait) = tick(state, true, false, || false);
      state = next;
      waits.push(wait);
    }
    assert_eq!(waits[..15], [BURST; 15]);
    assert_eq!(waits[15], IDLE);
    assert_eq!((BURST, BURST_TICKS), (10, 15));
  }

  #[test]
  fn notes_go_up_with_the_desktop_and_come_down_with_it() {
    let (up, action, wait) = tick(Tick::default(), true, false, || true);
    assert!(up.raised);
    assert_eq!((action, wait), (Move::Notes(true), RAISED));
    // While it stays up, notes that lost their place are lifted again.
    let (still, action, wait) = tick(up, true, false, || true);
    assert_eq!((action, wait), (Move::Relift, RAISED));
    let (down, action, wait) = tick(still, true, false, || false);
    assert!(!down.raised);
    assert_eq!((action, wait), (Move::Notes(false), IDLE));
  }

  #[test]
  fn off_it_never_looks() {
    let (next, action, wait) = tick(Tick::default(), false, true, never);
    // A foreground change starts no burst either.
    assert_eq!((next, action, wait), (Tick::default(), Move::Nothing, IDLE));
  }

  #[test]
  fn turned_off_while_raised_the_notes_come_down_once() {
    let raised = Tick {
      raised: true,
      burst: 3,
    };
    let (next, action, wait) = tick(raised, false, false, never);
    assert_eq!(
      (next, action, wait),
      (Tick::default(), Move::Notes(false), IDLE)
    );
    let (_, action, _) = tick(next, false, false, never);
    assert_eq!(action, Move::Nothing);
  }

  #[test]
  fn no_icons_no_host() {
    assert_eq!(icon_host(Some(PROGMAN), [20, 21], |_| false), None);
    assert_eq!(icon_host(None, [20], |_| true), None);
  }

  #[test]
  fn reads_the_setting_from_a_settings_change() {
    assert_eq!(
      survive_setting(r#"{"surviveShowDesktop":false}"#),
      Some(false)
    );
    let both = r#"{"theme":"dark","surviveShowDesktop":true}"#;
    assert_eq!(survive_setting(both), Some(true));
    // Changes to other settings leave it alone.
    assert_eq!(survive_setting(r#"{"theme":"dark"}"#), None);
    assert_eq!(survive_setting(r#"{"surviveShowDesktop":"yes"}"#), None);
    assert_eq!(survive_setting("not json"), None);
  }
}
