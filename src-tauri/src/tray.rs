use tauri::{
  AppHandle, Emitter,
  menu::{Menu, MenuItem, PredefinedMenuItem},
  tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
};

use crate::{app_windows, notes};

/// The icon in the notification area: left-click opens the main window,
/// right-click shows the menu. Settings joins the menu in chunk 8.
pub fn create(app: &AppHandle) -> tauri::Result<()> {
  let menu = Menu::with_items(
    app,
    &[
      &MenuItem::with_id(app, "new-note", "New note", true, None::<&str>)?,
      &MenuItem::with_id(app, "dashboard", "Dashboard", true, None::<&str>)?,
      &PredefinedMenuItem::separator(app)?,
      &MenuItem::with_id(app, "show-all", "Show all notes", true, None::<&str>)?,
      &MenuItem::with_id(app, "hide-all", "Hide all notes", true, None::<&str>)?,
      &PredefinedMenuItem::separator(app)?,
      &MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?,
    ],
  )?;

  let mut tray = TrayIconBuilder::with_id("main")
    .tooltip("Stucky Notes")
    .menu(&menu)
    .show_menu_on_left_click(false)
    .on_menu_event(|app, event| match event.id.as_ref() {
      "new-note" => notes::new_note(app),
      "dashboard" => app_windows::open_main(app),
      "show-all" => app_windows::run_chore(app, "show-all"),
      // Each note window hides itself, saving as it goes.
      "hide-all" => {
        if let Err(error) = app.emit("notes:hide-all", ()) {
          log::warn!("Couldn't hide the notes: {error}");
        }
      }
      // An exit code, so the prevent_exit check in lib.rs lets it through.
      "quit" => app.exit(0),
      _ => {}
    })
    .on_tray_icon_event(|tray, event| {
      if let TrayIconEvent::Click {
        button: MouseButton::Left,
        button_state: MouseButtonState::Up,
        ..
      } = event
      {
        app_windows::open_main(tray.app_handle());
      }
    });
  if let Some(icon) = app.default_window_icon() {
    tray = tray.icon(icon.clone());
  }
  tray.build(app)?;
  Ok(())
}
