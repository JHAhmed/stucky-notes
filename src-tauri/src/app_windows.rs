use tauri::window::{Effect, EffectsBuilder};
use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindowBuilder};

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
      // Mica behind the sidebar and around the card (DESIGN.md: Translucency).
      // The page paints a see-through canvas so it shows.
      .transparent(true)
      .effects(EffectsBuilder::new().effect(Effect::Mica).build())
      .build();
    if let Err(error) = built {
      log::warn!("Couldn't open the main window: {error}");
    }
  });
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
