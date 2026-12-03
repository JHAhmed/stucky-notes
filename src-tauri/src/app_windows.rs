use std::sync::Mutex;
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{
  AppHandle, Emitter, Manager, State, WebviewUrl, WebviewWindow, WebviewWindowBuilder, WindowEvent,
};
#[cfg(windows)]
use tauri::{Theme, window::Color};

/// The view the Dashboard should show next ("settings" from the tray), until
/// the page takes it with take_view.
#[derive(Default)]
pub struct PendingView(Mutex<Option<String>>);

/// True while the main window is being built, so a second open in that
/// moment doesn't build another (the first one shows itself).
static BUILDING_MAIN: AtomicBool = AtomicBool::new(false);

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
  if BUILDING_MAIN.swap(true, Ordering::SeqCst) {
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
    BUILDING_MAIN.store(false, Ordering::SeqCst);
    let window = match built {
      Ok(window) => window,
      Err(error) => {
        log::warn!("Couldn't open the main window: {error}");
        return;
      }
    };
    let handle = app.clone();
    window.on_window_event(move |event| {
      if let WindowEvent::Destroyed = event {
        crate::hotkey::resume(&handle);
      }
    });
    present(&window);
  });
}

/// The windows with a native frame, whose title bars are tinted.
#[cfg(windows)]
const FRAMED: [&str; 2] = ["main", "welcome"];

/// Opens the welcome window (src/routes/welcome) at the first launch. The
/// page makes the sample note beside it and sets "welcomed".
pub fn open_welcome(app: &AppHandle) {
  if let Some(window) = app.get_webview_window("welcome") {
    let _ = window.set_focus();
    return;
  }
  let app = app.clone();
  // Called from setup, which runs on the main thread, so build it on the
  // background runtime like the Dashboard.
  tauri::async_runtime::spawn(async move {
    let built = WebviewWindowBuilder::new(&app, "welcome", WebviewUrl::App("welcome".into()))
      .title("Welcome to Stucky Notes")
      .inner_size(440.0, 480.0)
      .resizable(false)
      // With both off, Windows shows only the close button.
      .maximizable(false)
      .minimizable(false)
      .center()
      .visible(false)
      .build();
    match built {
      Ok(window) => present(&window),
      Err(error) => log::warn!("Couldn't open the welcome window: {error}"),
    }
  });
}

/// The welcome window's "Open Dashboard".
#[tauri::command]
pub fn open_dashboard(app: AppHandle) {
  open_main(&app, None);
}

/// The dev storage page's "Show welcome again".
#[tauri::command]
pub fn show_welcome(app: AppHandle) {
  open_welcome(&app);
}

/// Shows a framed window that was built hidden: tints its title bar first, so
/// it never flashes the default, and re-tints it when Windows switches theme.
fn present(window: &WebviewWindow) {
  #[cfg(windows)]
  {
    tint(window);
    let watched = window.clone();
    window.on_window_event(move |event| {
      if let WindowEvent::ThemeChanged(_) = event {
        tint(&watched);
      }
    });
  }
  let _ = window.show();
  let _ = window.set_focus();
}

/// The view the tray asked for, if any. Taking it clears it.
#[tauri::command]
pub fn take_view(pending: State<PendingView>) -> Option<String> {
  pending.0.lock().ok()?.take()
}

/// Settings changed the theme: tint the framed windows' title bars to match.
pub fn retint(app: &AppHandle) {
  #[cfg(windows)]
  for label in FRAMED {
    if let Some(window) = app.get_webview_window(label) {
      tint(&window);
    }
  }
  #[cfg(not(windows))]
  let _ = app;
}

/// The title bar and the webview's background take the canvas colour for the
/// window's theme, so neither flashes white before the page paints. That's
/// window.theme(), not a ThemeChanged payload, so a theme forced in Settings
/// wins over Windows switching.
#[cfg(windows)]
fn tint(window: &WebviewWindow) {
  let theme = window.theme().unwrap_or(Theme::Light);
  if let Err(error) = crate::win32::tint_title_bar(window, theme) {
    log::warn!("Couldn't tint the title bar: {error}");
  }
  // {colors.canvas} from src/lib/styles/tokens.css.
  let canvas = match theme {
    Theme::Dark => Color(0x0c, 0x0c, 0x0e, 0xff),
    _ => Color(0xf3, 0xf3, 0xf5, 0xff),
  };
  if let Err(error) = window.set_background_color(Some(canvas)) {
    log::warn!("Couldn't set the window background: {error}");
  }
}

/// Runs a chore: a hidden window at chore/{name} that does its database work
/// in JS (Rust never touches the database), then destroys itself. False if
/// that chore is already running, so this one didn't start.
pub fn run_chore(app: &AppHandle, name: &'static str) -> bool {
  let label = format!("chore-{name}");
  if app.get_webview_window(&label).is_some() {
    return false;
  }
  let app = app.clone();
  tauri::async_runtime::spawn(async move {
    let url = WebviewUrl::App(format!("chore/{name}").into());
    let built = WebviewWindowBuilder::new(&app, label, url)
      .visible(false)
      // Building a focused webview takes the keyboard, even in a hidden
      // window. Chores run on timers, while you may be typing (A-02).
      .focused(false)
      .skip_taskbar(true)
      .build();
    if let Err(error) = built {
      log::warn!("Couldn't run the {name} chore: {error}");
    }
  });
  true
}
