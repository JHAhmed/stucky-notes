//! Chores: hidden windows at chore/{name} that do database work in JS, since
//! Rust never touches the database. Each does one job and says how it went
//! with finish_chore. One that fails or never answers is logged, and Rust
//! picks up from there (A-06).

use std::collections::HashMap;
use std::sync::{Mutex, MutexGuard, PoisonError};
use std::time::Duration;
use tauri::{AppHandle, Manager, State, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

/// A chore takes a second or two. Long enough for a slow PC that's starting up.
const LIMIT: Duration = Duration::from_secs(2 * 60);

/// The chores running now, by name. Each run has its own number, so the time
/// limit of one never ends the next.
#[derive(Default)]
pub struct Chores(Mutex<Runs>);

#[derive(Default)]
struct Runs {
  last: u64,
  running: HashMap<String, u64>,
}

impl Chores {
  fn lock(&self) -> MutexGuard<'_, Runs> {
    self.0.lock().unwrap_or_else(PoisonError::into_inner)
  }

  /// The run's number, or None if that chore is already running.
  fn start(&self, name: &str) -> Option<u64> {
    let mut runs = self.lock();
    if runs.running.contains_key(name) {
      return None;
    }
    runs.last += 1;
    let run = runs.last;
    runs.running.insert(name.to_owned(), run);
    Some(run)
  }

  /// False if that run had ended already.
  fn end(&self, name: &str, run: u64) -> bool {
    let mut runs = self.lock();
    let current = runs.running.get(name) == Some(&run);
    if current {
      runs.running.remove(name);
    }
    current
  }

  fn current(&self, name: &str) -> Option<u64> {
    self.lock().running.get(name).copied()
  }
}

fn label(name: &str) -> String {
  format!("chore-{name}")
}

/// Runs a chore. False if that one is already running, so this one didn't start.
pub fn run(app: &AppHandle, name: &'static str) -> bool {
  // The last one's window may still be closing.
  if app.get_webview_window(&label(name)).is_some() {
    return false;
  }
  let Some(run) = app.state::<Chores>().start(name) else {
    return false;
  };
  let building = app.clone();
  tauri::async_runtime::spawn(async move {
    let url = WebviewUrl::App(format!("chore/{name}").into());
    let built = WebviewWindowBuilder::new(&building, label(name), url)
      .visible(false)
      // Building a focused webview takes the keyboard, even in a hidden
      // window. Chores run on timers, while you may be typing (A-02).
      .focused(false)
      .skip_taskbar(true)
      .build();
    if let Err(error) = built {
      end(&building, name, run, Some(&error.to_string()));
    }
  });
  let waiting = app.clone();
  std::thread::spawn(move || {
    std::thread::sleep(LIMIT);
    end(&waiting, name, run, Some("it never finished"));
  });
  true
}

/// The chore's page is done. `error` is why it couldn't do its job, if it couldn't.
// Async, so it runs off the main thread: a failed backup waits for a lock.
#[tauri::command]
pub async fn finish_chore(
  window: WebviewWindow,
  chores: State<'_, Chores>,
  error: Option<String>,
) -> Result<(), String> {
  if let Some(name) = window.label().strip_prefix("chore-")
    && let Some(run) = chores.current(name)
  {
    end(window.app_handle(), name, run, error.as_deref());
  }
  Ok(())
}

/// Ends that run, once: closes its window, and after a failure logs it and
/// tells whoever counts on the chore.
fn end(app: &AppHandle, name: &str, run: u64, error: Option<&str>) {
  if !app.state::<Chores>().end(name, run) {
    return;
  }
  if let Some(window) = app.get_webview_window(&label(name))
    && let Err(error) = window.destroy()
  {
    log::warn!("Couldn't close the {name} chore: {error}");
  }
  let Some(error) = error else { return };
  log::warn!("The {name} chore failed: {error}");
  match name {
    "wake" => crate::wake::retry(app),
    "backup" => crate::daily::chore_failed(app),
    _ => {}
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn one_of_each_chore_at_a_time() {
    let chores = Chores::default();
    let wake = chores.start("wake").unwrap();
    assert_eq!(chores.start("wake"), None);
    assert!(chores.start("backup").is_some());
    assert!(chores.end("wake", wake));
    assert!(chores.start("wake").is_some());
  }

  #[test]
  fn a_run_ends_once_and_never_ends_the_next() {
    let chores = Chores::default();
    let first = chores.start("wake").unwrap();
    assert!(chores.end("wake", first));
    assert!(!chores.end("wake", first));
    let second = chores.start("wake").unwrap();
    // The first one's time limit, two minutes later.
    assert!(!chores.end("wake", first));
    assert_eq!(chores.current("wake"), Some(second));
  }
}
