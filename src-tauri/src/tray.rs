use tauri::{
  AppHandle, Emitter, Wry,
  menu::{Menu, MenuEvent, MenuItem, PredefinedMenuItem},
  tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
};

use crate::{app_windows, hotkey, notes, updates};

/// The icon in the notification area: left-click opens the main window,
/// right-click shows the menu.
pub fn create(app: &AppHandle) -> tauri::Result<()> {
  // One handler for every menu pick, so it survives set_menu below.
  app.on_menu_event(on_pick);

  let mut tray = TrayIconBuilder::with_id("main")
    .tooltip("Stucky Notes")
    .menu(&menu(app)?)
    .show_menu_on_left_click(false)
    .on_tray_icon_event(|tray, event| {
      if let TrayIconEvent::Click {
        button: MouseButton::Left,
        button_state: MouseButtonState::Up,
        ..
      } = event
      {
        app_windows::open_main(tray.app_handle(), None);
      }
    });
  if let Some(icon) = app.default_window_icon() {
    tray = tray.icon(icon.clone());
  }
  tray.build(app)?;
  Ok(())
}

/// Rebuilds the menu and tooltip: after an update downloads, and after the
/// hotkey changes.
pub fn refresh(app: &AppHandle) -> tauri::Result<()> {
  if let Some(tray) = app.tray_by_id("main") {
    tray.set_menu(Some(menu(app)?))?;
    tray.set_tooltip(Some(match updates::ready_version(app) {
      Some(_) => "Stucky Notes – update ready",
      None => "Stucky Notes",
    }))?;
  }
  Ok(())
}

fn menu(app: &AppHandle) -> tauri::Result<Menu<Wry>> {
  // Windows right-aligns whatever follows a tab, as menus show their keys.
  let new_note = match hotkey::shown(app) {
    Some(keys) => format!("New note\t{keys}"),
    None => "New note".to_owned(),
  };
  let menu = Menu::with_items(
    app,
    &[
      &MenuItem::with_id(app, "new-note", new_note, true, None::<&str>)?,
      &MenuItem::with_id(app, "dashboard", "Open Dashboard", true, None::<&str>)?,
      &MenuItem::with_id(app, "settings", "Settings", true, None::<&str>)?,
      &PredefinedMenuItem::separator(app)?,
      &MenuItem::with_id(app, "show-all", "Show all notes", true, None::<&str>)?,
      &MenuItem::with_id(app, "hide-all", "Hide all notes", true, None::<&str>)?,
      &MenuItem::with_id(app, "tidy", "Tidy notes", true, None::<&str>)?,
      &PredefinedMenuItem::separator(app)?,
      &MenuItem::with_id(app, "quit", "Quit Stucky Notes", true, None::<&str>)?,
    ],
  )?;
  if let Some(version) = updates::ready_version(app) {
    let text = format!("Restart to update to {version}");
    menu.prepend_items(&[
      &MenuItem::with_id(app, "update", text, true, None::<&str>)?,
      &PredefinedMenuItem::separator(app)?,
    ])?;
  }
  Ok(menu)
}

fn on_pick(app: &AppHandle, event: MenuEvent) {
  match event.id.as_ref() {
    "update" => updates::install_update(app.clone()),
    "new-note" => notes::new_note(app),
    "dashboard" => app_windows::open_main(app, None),
    "settings" => app_windows::open_main(app, Some("settings")),
    "show-all" => {
      app_windows::run_chore(app, "show-all");
    }
    // The chore lines the shown notes up; each note moves itself (R-11).
    "tidy" => {
      app_windows::run_chore(app, "tidy");
    }
    // Each note window hides itself, saving as it goes.
    "hide-all" => {
      if let Err(error) = app.emit("notes:hide-all", ()) {
        log::warn!("Couldn't hide the notes: {error}");
      }
    }
    // Save first, then exit with a code so prevent_exit in lib.rs lets it
    // through. A downloaded update installs on the way out, without starting
    // the app again; install() ends the process itself when it works.
    "quit" => {
      let app = app.clone();
      std::thread::spawn(move || {
        notes::save_all(&app);
        crate::database::checkpoint(&app);
        updates::install(&app, false);
        app.exit(0);
      });
    }
    _ => {}
  }
}
