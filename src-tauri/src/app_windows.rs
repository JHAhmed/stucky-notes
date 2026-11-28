use std::sync::Mutex;
use tauri::{AppHandle, Emitter, Manager, State, WebviewUrl, WebviewWindowBuilder};
#[cfg(windows)]
use tauri::{Theme, WebviewWindow, WindowEvent};

/// The view the Dashboard should show next ("settings" from the tray), until
/// the page takes it with take_view.
#[derive(Default)]
pub struct PendingView(Mutex<Option<String>>);

/// Opens the main window (the Dashboard, from chunk 7), or brings it forward,
/// optionally on a view. It isn't created at launch, and closing it destroys
/// it: the app keeps running in the tray.
pub fn open_main(app: &AppHandle, view: Option<&str>) {
  if let Some(view) = view
    && let Ok(mut pending) = app.state::<PendingView>().0.lock()
  {
    *pending = Some(view.to_owned());
  }
  if let Some(window) = app.get_webview_window("main") {
    let _ = window.unminimize();
    let _ = window.show();
    let _ = window.set_focus();
    // An open Dashboard hears this and takes the view; a new one takes it as
    // it loads.
    if view.is_some() {
      let _ = app.emit_to("main", "dashboard:view", ());
    }
    return;
  }
  let app = app.clone();
  // The tray and shortcut handlers run on the main thread, and building a
  // window waits on that thread, so build it on Tauri's background runtime.
  tauri::async_runtime::spawn(async move {
    let built = WebviewWindowBuilder::new(&app, "main", WebviewUrl::default())
      .title("Stucky Notes")
      .inner_size(1040.0, 640.0)
      .min_inner_size(720.0, 480.0)
      .center()
      // Hidden until the title bar is tinted, so it never flashes the default.
      .visible(false)
      .build();
    let window = match built {
      Ok(window) => window,
      Err(error) => {
        log::warn!("Couldn't open the main window: {error}");
        return;
      }
    };
    #[cfg(windows)]
    {
      tint(&window);
      // Switching Windows between light and dark re-tints it.
      let watched = window.clone();
      window.on_window_event(move |event| {
        if let WindowEvent::ThemeChanged(_) = event {
          tint(&watched);
        }
      });
    }
    let _ = window.show();
    let _ = window.set_focus();
  });
}

/// The view the tray asked for, if any. Taking it clears it.
#[tauri::command]
pub fn take_view(pending: State<PendingView>) -> Option<String> {
  pending.0.lock().ok()?.take()
}

/// Settings changed the theme: tint the Dashboard's title bar to match.
pub fn retint_main(app: &AppHandle) {
  #[cfg(windows)]
  if let Some(window) = app.get_webview_window("main") {
    tint(&window);
  }
  #[cfg(not(windows))]
  let _ = app;
}

/// The title bar takes the canvas colour for the window's theme. That's
/// window.theme(), not a ThemeChanged payload, so a theme forced in Settings
/// wins over Windows switching.
#[cfg(windows)]
fn tint(window: &WebviewWindow) {
  let theme = window.theme().unwrap_or(Theme::Light);
  if let Err(error) = crate::win32::tint_title_bar(window, theme) {
    log::warn!("Couldn't tint the title bar: {error}");
  }
}

/// Runs a chore: a hidden window at chore/{name} that does its database work
/// in JS (Rust never touches the database), then destroys itself.
pub fn run_chore(app: &AppHandle, name: &'static str) {
  let label = format!("chore-{name}");
  if app.get_webview_window(&label).is_some() {
    return;
  }
  let app = app.clone();
  tauri::async_runtime::spawn(async move {
    let url = WebviewUrl::App(format!("chore/{name}").into());
    let built = WebviewWindowBuilder::new(&app, label, url)
      .visible(false)
      .skip_taskbar(true)
      .build();
    if let Err(error) = built {
      log::warn!("Couldn't run the {name} chore: {error}");
    }
  });
}
