use crate::show_desktop::{self, ShowDesktop};
use tauri::{
  AppHandle, Emitter, Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder, WindowEvent,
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

/// Opens a window for a brand-new note. The page sees "?new", saves the note
/// at the mouse cursor and focuses it. Used by Ctrl+Alt+N and the tray.
pub fn new_note(app: &AppHandle) {
  let id = uuid::Uuid::new_v4().to_string();
  let app = app.clone();
  // Building a window waits on the main thread, where the tray and shortcut
  // handlers run, so build it on Tauri's background runtime.
  tauri::async_runtime::spawn(async move {
    if let Err(error) = build_note_window(&app, &id, format!("note/{id}?new")) {
      log::warn!("Couldn't open a new note: {error}");
    }
  });
}

/// The Dashboard's New note button: the same as Ctrl+Alt+N.
#[tauri::command]
pub fn create_note(app: AppHandle) {
  new_note(&app);
}

fn build_note_window(app: &AppHandle, id: &str, path: String) -> tauri::Result<()> {
  let window = WebviewWindowBuilder::new(app, label(id), WebviewUrl::App(path.into()))
    .title("Note")
    .inner_size(NOTE_SIZE.0 + 2.0 * MARGIN, NOTE_SIZE.1 + 2.0 * MARGIN)
    .min_inner_size(
      NOTE_MIN_SIZE.0 + 2.0 * MARGIN,
      NOTE_MIN_SIZE.1 + 2.0 * MARGIN,
    )
    .center()
    .visible(false)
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

    // Low memory while unfocused, normal while you're using the note.
    let watched = window.clone();
    // Notes can't be minimised, but three dev notes were once saved at a
    // minimised window's size (C-29). Say so if one ever is, once per window.
    let told = std::sync::atomic::AtomicBool::new(false);
    window.on_window_event(move |event| match event {
      WindowEvent::Focused(focused) => crate::win32::set_low_memory(&watched, !focused),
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

/// Asks every note to save now, then gives them a moment to finish. Quit and
/// Restart to update both end the app straight after.
pub fn save_all(app: &AppHandle) {
  if let Err(error) = app.emit("app:before-exit", ()) {
    log::warn!("Couldn't ask the notes to save: {error}");
  }
  std::thread::sleep(std::time::Duration::from_millis(500));
}
