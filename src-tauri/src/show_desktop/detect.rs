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

  #[test]
  fn no_icons_no_host() {
    assert_eq!(icon_host(Some(PROGMAN), [20, 21], |_| false), None);
    assert_eq!(icon_host(None, [20], |_| true), None);
  }
}
