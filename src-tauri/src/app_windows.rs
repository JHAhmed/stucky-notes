use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindowBuilder};
#[cfg(windows)]
use tauri::{Theme, WebviewWindow, WindowEvent};

/// Opens the main window (the Dashboard, from chunk 7), or brings it forward.
/// It isn't created at launch, and closing it destroys it: the app keeps
/// running in the tray.
pub fn open_main(app: &AppHandle) {
  if let Some(window) = app.get_webview_window("main") {
    let _ = window.unminimize();
    let _ = window.show();
    let _ = window.set_focus();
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
      tint(&window, window.theme().unwrap_or(Theme::Light));
      // Switching Windows between light and dark re-tints it.
      let watched = window.clone();
      window.on_window_event(move |event| {
        if let WindowEvent::ThemeChanged(theme) = event {
          tint(&watched, *theme);
        }
      });
    }
    let _ = window.show();
    let _ = window.set_focus();
  });
}

/// The title bar takes the canvas colour for the theme.
#[cfg(windows)]
fn tint(window: &WebviewWindow, theme: Theme) {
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
