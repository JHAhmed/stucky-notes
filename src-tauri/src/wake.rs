//! "Hide until…" (R-09): Rust keeps the times hidden notes are due back, not
//! the notes. When one comes, the wake chore finds every due note in the
//! database and shows it. A time whose note was shown early finds nothing.

use std::sync::{Condvar, Mutex};
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Manager, State};

/// Never sleeps longer, so a PC waking from sleep catches up within this.
const MAX_WAIT: Duration = Duration::from_secs(30);

/// A wake chore still running might miss a time that comes meanwhile: try
/// that one again this much later.
const RETRY_MS: i64 = 2_000;

/// And this much later after a wake chore that failed.
const FAILED_RETRY_MS: i64 = 60_000;

#[derive(Default)]
pub struct Wakes {
  times: Mutex<Vec<i64>>,
  changed: Condvar,
}

/// Milliseconds since 1970, like the notes' times.
pub(crate) fn now() -> i64 {
  SystemTime::now()
    .duration_since(UNIX_EPOCH)
    .map(|since| i64::try_from(since.as_millis()).unwrap_or(i64::MAX))
    .unwrap_or(0)
}

/// Drops every time that has come. True if any had.
fn due(times: &mut Vec<i64>, now: i64) -> bool {
  let before = times.len();
  times.retain(|&at| at > now);
  times.len() != before
}

/// How long to sleep: until the earliest time, at most MAX_WAIT.
fn wait_for(times: &[i64], now: i64) -> Duration {
  times
    .iter()
    .min()
    .map(|&at| Duration::from_millis(u64::try_from(at.saturating_sub(now)).unwrap_or(0)))
    .unwrap_or(MAX_WAIT)
    .min(MAX_WAIT)
}

/// A note was hidden until `at` (milliseconds since 1970).
#[tauri::command]
pub fn schedule_wake(wakes: State<Wakes>, at: i64) {
  if let Ok(mut times) = wakes.times.lock() {
    times.push(at);
  }
  wakes.changed.notify_one();
}

/// The wake chore failed, and its time is gone from the list: look again soon,
/// or the note stays hidden (A-06).
pub fn retry(app: &AppHandle) {
  schedule_wake(app.state::<Wakes>(), now() + FAILED_RETRY_MS);
}

/// The timer: sleeps until the earliest time, then runs the wake chore.
pub fn watch(app: &AppHandle) {
  app.manage(Wakes::default());
  let app = app.clone();
  std::thread::spawn(move || {
    let wakes = app.state::<Wakes>();
    let Ok(mut times) = wakes.times.lock() else {
      return;
    };
    loop {
      if due(&mut times, now()) && !crate::chores::run(&app, "wake") {
        times.push(now() + RETRY_MS);
      }
      let wait = wait_for(&times, now());
      times = match wakes.changed.wait_timeout(times, wait) {
        Ok((times, _)) => times,
        Err(_) => return,
      };
    }
  });
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn due_drops_the_times_that_have_come() {
    let mut times = vec![5, 1, 9];
    assert!(due(&mut times, 5));
    assert_eq!(times, vec![9]);
    assert!(!due(&mut times, 5));
    assert_eq!(times, vec![9]);
    assert!(!due(&mut Vec::new(), 5));
  }

  #[test]
  fn wait_for_sleeps_until_the_earliest_but_never_long() {
    assert_eq!(wait_for(&[9_000, 20_000], 1_000), Duration::from_secs(8));
    assert_eq!(wait_for(&[100_000], 0), MAX_WAIT);
    assert_eq!(wait_for(&[], 0), MAX_WAIT);
    assert_eq!(wait_for(&[500], 1_000), Duration::ZERO);
  }
}
