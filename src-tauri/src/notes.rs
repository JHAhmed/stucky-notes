use crate::show_desktop::{self, ShowDesktop};
use std::collections::HashSet;
use std::sync::{Condvar, Mutex};
use std::time::Duration;
use tauri::{
  AppHandle, Emitter, Manager, State, WebviewUrl, WebviewWindow, WebviewWindowBuilder, WindowEvent,
};

// A note window is the note plus a transparent margin that holds its shadow
// and Windows' resize strip. Logical pixels. The note page pads by the same
// 8px (p-2).
const MARGIN: f64 = 8.0;
const NOTE_SIZE: (f64, f64) = (260.0, 260.0);
const NOTE_MIN_SIZE: (f64, f64) = (200.0, 160.0);

fn label(id: &str) -> String {
  format!("note-{id}")
}

/// Opens the note's window, or shows it if it's already open. With focus,
/// it also comes forward (the Dashboard's Open); without, it stays where it
/// is in the stack (notes reopening at launch).
/// The window starts hidden: the note page moves it to its saved spot and
/// then shows it through set_note_layer. With wake, its "Hide until…" came:
/// the page brings it back in front (bring_back, R-09).
// Async because building a window from a sync command deadlocks on Windows.
#[tauri::command]
pub async fn open_note(app: AppHandle, id: String, focus: bool, wake: bool) -> Result<(), String> {
  if let Some(window) = app.get_webview_window(&label(&id)) {
    window.show().map_err(|e| e.to_string())?;
    if focus {
      window.set_focus().map_err(|e| e.to_string())?;
    }
    return Ok(());
  }
  // Two quick opens of one note (C-13): the second used to fail with
  // "already exists". The window being built shows itself once it's set up.
  let Some(_claim) = Opening::claim(&app, &label(&id)) else {
    return Ok(());
  };
  let path = match (focus, wake) {
    (true, _) => format!("note/{id}?focus"),
    (false, true) => format!("note/{id}?wake"),
    (false, false) => format!("note/{id}"),
  };
  build_note_window(&app, &id, path, focus).map_err(|e| e.to_string())
}

/// The note windows being built right now, by label.
#[derive(Default)]
pub struct Opening(Mutex<HashSet<String>>);

impl Opening {
  /// Marks the label as being built until the claim is dropped, or None if
  /// it already is.
  fn claim<'a>(app: &'a AppHandle, label: &str) -> Option<Claim<'a>> {
    let opening = app.state::<Opening>().inner();
    opening
      .start(label)
      .then(|| Claim(opening, label.to_owned()))
  }

  fn start(&self, label: &str) -> bool {
    self
      .0
      .lock()
      .unwrap_or_else(|e| e.into_inner())
      .insert(label.to_owned())
  }

  fn finish(&self, label: &str) {
    self
      .0
      .lock()
      .unwrap_or_else(|e| e.into_inner())
      .remove(label);
  }
}

/// Releases its label when dropped, whether the build worked or not.
struct Claim<'a>(&'a Opening, String);

impl Drop for Claim<'_> {
  fn drop(&mut self) {
    self.0.finish(&self.1);
  }
}

/// Opens a window for a brand-new note. The page sees "?new", saves the note
/// at the mouse cursor and focuses it. Used by Ctrl+Alt+N and the tray.
pub fn new_note(app: &AppHandle) {
  let id = uuid::Uuid::new_v4().to_string();
  let app = app.clone();
  // Building a window waits on the main thread, where the tray and shortcut
  // handlers run, so build it on Tauri's background runtime.
  tauri::async_runtime::spawn(async move {
    if let Err(error) = build_note_window(&app, &id, format!("note/{id}?new"), true) {
      log::warn!("Couldn't open a new note: {error}");
    }
  });
}

/// The Dashboard's New note button: the same as Ctrl+Alt+N.
#[tauri::command]
pub fn create_note(app: AppHandle) {
  new_note(&app);
}

fn build_note_window(app: &AppHandle, id: &str, path: String, focus: bool) -> tauri::Result<()> {
  let window = WebviewWindowBuilder::new(app, label(id), WebviewUrl::App(path.into()))
    .title("Note")
    .inner_size(NOTE_SIZE.0 + 2.0 * MARGIN, NOTE_SIZE.1 + 2.0 * MARGIN)
    .min_inner_size(
      NOTE_MIN_SIZE.0 + 2.0 * MARGIN,
      NOTE_MIN_SIZE.1 + 2.0 * MARGIN,
    )
    .center()
    .visible(false)
    // Building a focused webview takes the keyboard, even in a hidden window,
    // from the note you're typing in (A-02).
    .focused(focus)
    // Frameless and see-through: the page draws the note itself.
    .decorations(false)
    .transparent(true)
    // No Windows shadow or border; the note's shadow is CSS.
    .shadow(false)
    // Avoids a white flash before the page paints.
    .no_redirection_bitmap(true)
    .skip_taskbar(true)
    // Stops a double-click on the header from maximizing the note.
    .maximizable(false)
    // Win+D minimises every window that can be minimised. Notes have no
    // minimise button anyway, so they can't be, and Win+D leaves them be.
    .minimizable(false)
    .build()?;

  #[cfg(windows)]
  {
    if let Err(error) = crate::win32::hide_from_alt_tab(&window) {
      log::warn!("Couldn't hide a note from Alt+Tab: {error}");
    }
    // Snaps to the other notes and the screen's edge while dragged (R-11).
    crate::snap::attach(&window);

    // Low memory while unfocused, normal while you're using the note. A note
    // that opens without focus never gets a focus event, so start it low (C-25).
    if !focus {
      crate::win32::set_low_memory(&window, true);
    }
    let watched = window.clone();
    // Notes can't be minimised, but three dev notes were once saved at a
    // minimised window's size (C-29). Say so if one ever is, once per window.
    let told = std::sync::atomic::AtomicBool::new(false);
    window.on_window_event(move |event| match event {
      WindowEvent::Focused(focused) => crate::win32::set_low_memory(&watched, !focused),
      // Closed notes leave the Win+D watcher's list (N-11).
      WindowEvent::Destroyed => watched.state::<ShowDesktop>().forget(watched.label()),
      WindowEvent::Resized(_)
        if watched.is_minimized().unwrap_or(false)
          && !told.swap(true, std::sync::atomic::Ordering::Relaxed) =>
      {
        log::warn!("{} was minimised", watched.label());
      }
      _ => {}
    });
  }

  Ok(())
}

/// Destroys the note's window if it's open. Destroying (not hiding) frees
/// its memory.
#[tauri::command]
pub fn close_note(app: AppHandle, id: String) -> Result<(), String> {
  if let Some(window) = app.get_webview_window(&label(&id)) {
    window.destroy().map_err(|e| e.to_string())?;
  }
  Ok(())
}

/// Puts the calling note window on top of everything or on the desktop
/// under everything, then shows it. Without focus, a note that opens while
/// you're in the Dashboard leaves the Dashboard in front.
// Sync, so it runs on the main thread, where show() happens before it returns.
#[tauri::command]
pub fn set_note_layer(window: WebviewWindow, layer: String, focus: bool) -> Result<(), String> {
  let on_top = match layer.as_str() {
    "top" => true,
    "desktop" => false,
    other => return Err(format!("unknown layer: {other}")),
  };
  // While Win+D has the desktop raised, a desktop note goes above it too.
  let raised = window
    .state::<ShowDesktop>()
    .record_layer(window.label(), on_top);
  let above = on_top || raised;
  show_desktop::place(&window, above).map_err(|e| e.to_string())?;

  #[cfg(windows)]
  let before = crate::win32::front();
  window.show().map_err(|e| e.to_string())?;
  // Showing a window focuses it, which can lift a desktop note above other
  // apps until it loses focus. Push it down again.
  if !above {
    window
      .set_always_on_bottom(true)
      .map_err(|e| e.to_string())?;
  }
  #[cfg(windows)]
  if !focus {
    crate::win32::give_front_back(&window, before);
  }
  Ok(())
}

/// A desktop note comes forward while you're using it and sinks under
/// everything again when you're done. On-top notes never call this.
#[tauri::command]
pub fn set_note_raised(window: WebviewWindow, raised: bool) -> Result<(), String> {
  // While Win+D has the desktop raised, desktop notes stay on top of it.
  // Without this, the note you'd just used sank as Win+D took its focus.
  if window.state::<ShowDesktop>().is_raised() {
    return Ok(());
  }
  let result = if raised {
    // Clearing the bottom flag leaves the window where it is in the stack.
    // Setting and clearing "on top" lifts it above the other normal windows.
    window
      .set_always_on_bottom(false)
      .and_then(|_| window.set_always_on_top(true))
      .and_then(|_| window.set_always_on_top(false))
  } else {
    // Cleared first so Tauri really applies it (see show_desktop::place).
    window
      .set_always_on_bottom(false)
      .and_then(|_| window.set_always_on_bottom(true))
  };
  result.map_err(|e| e.to_string())
}

/// A desktop note whose "Hide until…" came (R-09): in front, without focus,
/// until you click anywhere else. A note on top is in front already, so the
/// page doesn't call this for one.
#[tauri::command]
pub fn bring_back(window: WebviewWindow) -> Result<(), String> {
  // Above everything already while Win+D has the desktop raised.
  if window.state::<ShowDesktop>().is_raised() {
    return Ok(());
  }
  set_note_raised(window.clone(), true)?;
  #[cfg(windows)]
  sink_on_next_click(window);
  Ok(())
}

/// Watches the foreground window. When it changes to anything but the note
/// (you clicked somewhere), the note sinks to the desktop again. If it's the
/// note itself, the page's own focus handling takes over from here.
#[cfg(windows)]
fn sink_on_next_click(window: WebviewWindow) {
  // Window handles as numbers: HWND can't cross to another thread.
  let id = |hwnd: windows::Win32::Foundation::HWND| hwnd.0 as isize;
  let before = id(crate::win32::front());
  std::thread::spawn(move || {
    loop {
      std::thread::sleep(std::time::Duration::from_millis(250));
      // Gone: hidden or trashed meanwhile.
      let Ok(note) = window.hwnd() else { return };
      let now = id(crate::win32::front());
      if now == before {
        continue;
      }
      if now != id(note) {
        let _ = set_note_raised(window, false);
      }
      return;
    }
  });
}

/// Which windows still owe an answer to Quit's "save now" (C-15).
#[derive(Default)]
pub struct ExitSaves {
  waiting: Mutex<(u64, HashSet<String>)>,
  answered: Condvar,
}

impl ExitSaves {
  /// A new request, waiting on these windows. Returns its id.
  fn start(&self, labels: HashSet<String>) -> u64 {
    let mut waiting = self.waiting.lock().unwrap_or_else(|e| e.into_inner());
    waiting.0 += 1;
    waiting.1 = labels;
    waiting.0
  }

  /// A window finished saving for request `id`. Old requests are ignored.
  fn saved(&self, id: u64, label: &str) {
    let mut waiting = self.waiting.lock().unwrap_or_else(|e| e.into_inner());
    if waiting.0 == id {
      waiting.1.remove(label);
      self.answered.notify_all();
    }
  }

  /// Waits until every window has answered, or `timeout` passes. Returns the
  /// ones that didn't answer.
  fn wait(&self, timeout: Duration) -> Vec<String> {
    let waiting = self.waiting.lock().unwrap_or_else(|e| e.into_inner());
    let (waiting, _) = self
      .answered
      .wait_timeout_while(waiting, timeout, |waiting| !waiting.1.is_empty())
      .unwrap_or_else(|e| e.into_inner());
    waiting.1.iter().cloned().collect()
  }
}

/// A window's answer to `app:before-exit`: its saves are written.
#[tauri::command]
pub fn exit_saved(window: tauri::Window, saves: State<ExitSaves>, id: u64) {
  saves.saved(id, window.label());
}

/// Asks the Dashboard and every note to save now, and waits until each says
/// it has, for up to 2 s. Quit and Restart to update both end the app
/// straight after. Runs on its own thread: the answers come in on the main one.
pub fn save_all(app: &AppHandle) {
  let labels: HashSet<String> = app
    .webview_windows()
    .into_keys()
    .filter(|label| label == "main" || label.starts_with("note-"))
    .collect();
  let saves = app.state::<ExitSaves>();
  let id = saves.start(labels);
  if let Err(error) = app.emit("app:before-exit", id) {
    log::warn!("Couldn't ask the windows to save: {error}");
    return;
  }
  let late = saves.wait(Duration::from_secs(2));
  if !late.is_empty() {
    log::warn!("Quitting without an answer from {}", late.join(", "));
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  fn labels(names: &[&str]) -> HashSet<String> {
    names.iter().map(|name| (*name).to_owned()).collect()
  }

  #[test]
  fn a_note_being_built_cant_be_built_again_until_it_is_done() {
    let opening = Opening::default();
    assert!(opening.start("note-a"));
    assert!(!opening.start("note-a"));
    assert!(opening.start("note-b"));
    opening.finish("note-a");
    assert!(opening.start("note-a"));
  }

  #[test]
  fn exit_saves_end_when_every_window_answers() {
    let saves = std::sync::Arc::new(ExitSaves::default());
    let id = saves.start(labels(&["main", "note-a"]));
    let answering = saves.clone();
    std::thread::spawn(move || {
      answering.saved(id, "main");
      answering.saved(id, "note-a");
    });
    let started = std::time::Instant::now();
    assert!(saves.wait(Duration::from_secs(5)).is_empty());
    assert!(started.elapsed() < Duration::from_secs(1));
  }

  #[test]
  fn exit_saves_give_up_on_a_window_that_never_answers() {
    let saves = ExitSaves::default();
    let id = saves.start(labels(&["main", "note-a"]));
    saves.saved(id, "main");
    assert_eq!(saves.wait(Duration::from_millis(50)), vec!["note-a"]);
  }

  #[test]
  fn exit_saves_ignore_an_answer_to_an_old_request() {
    let saves = ExitSaves::default();
    let old = saves.start(labels(&["note-a"]));
    saves.start(labels(&["note-a"]));
    saves.saved(old, "note-a");
    assert_eq!(saves.wait(Duration::from_millis(10)), vec!["note-a"]);
  }
}
