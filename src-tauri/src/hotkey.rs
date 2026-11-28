use serde::Serialize;
use std::sync::Mutex;
use tauri::{AppHandle, Manager, State};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut};
use tauri_plugin_store::StoreExt;

/// The new-note hotkey until you pick another in Settings. Accelerators use
/// KeyboardEvent.code names (KeyN, Digit5), which the plugin parses.
pub const DEFAULT: &str = "Ctrl+Alt+KeyN";

#[derive(Clone, Serialize)]
pub struct Status {
  accelerator: String,
  /// False when another app holds the keys; Settings says so.
  registered: bool,
}

/// The hotkey in use, kept by Tauri for the commands below.
pub struct Hotkey(Mutex<Status>);

/// At launch: the saved hotkey (or the default), registered if Windows allows.
pub fn register_saved(app: &AppHandle) {
  let accelerator = crate::settings::get(app, "hotkey")
    .and_then(|value| value.as_str().map(str::to_owned))
    .filter(|text| text.parse::<Shortcut>().is_ok())
    .unwrap_or_else(|| DEFAULT.to_owned());
  // If another app owns the keys, carry on without them: the tray's New note
  // still works, and Settings shows the problem.
  let registered = match register(app, &accelerator) {
    Ok(()) => true,
    Err(error) => {
      log::warn!("Couldn't register {accelerator}: {error}");
      false
    }
  };
  app.manage(Hotkey(Mutex::new(Status {
    accelerator,
    registered,
  })));
}

fn register(app: &AppHandle, accelerator: &str) -> Result<(), String> {
  let shortcut: Shortcut = accelerator.parse().map_err(|_| "unsupported".to_owned())?;
  app
    .global_shortcut()
    .register(shortcut)
    .map_err(|_| "taken".to_owned())
}

/// The hotkey in use, and whether Windows let us have it.
#[tauri::command]
pub fn hotkey_status(state: State<Hotkey>) -> Result<Status, String> {
  state
    .0
    .lock()
    .map(|status| status.clone())
    .map_err(|e| e.to_string())
}

/// Swaps the new-note hotkey, saving it only once Windows accepts it.
/// Fails with "unsupported" or "taken", and the old hotkey stays.
#[tauri::command]
pub fn set_hotkey(app: AppHandle, state: State<Hotkey>, accelerator: String) -> Result<(), String> {
  let mut status = state.0.lock().map_err(|e| e.to_string())?;
  let _ = app.global_shortcut().unregister_all();
  if let Err(error) = register(&app, &accelerator) {
    log::warn!("Couldn't register {accelerator}: {error}");
    if status.registered {
      let _ = register(&app, &status.accelerator);
    }
    return Err(error);
  }
  let store = app
    .store(crate::settings::FILE)
    .map_err(|e| e.to_string())?;
  store.set("hotkey", accelerator.clone());
  store.save().map_err(|e| e.to_string())?;
  *status = Status {
    accelerator,
    registered: true,
  };
  Ok(())
}

#[cfg(test)]
mod tests {
  use super::*;
  use tauri_plugin_global_shortcut::{Code, Modifiers};

  #[test]
  fn parses_the_page_s_accelerators() {
    let default: Shortcut = DEFAULT.parse().unwrap();
    assert_eq!(
      default,
      Shortcut::new(Some(Modifiers::CONTROL | Modifiers::ALT), Code::KeyN)
    );
    let digit: Shortcut = "Ctrl+Shift+Digit5".parse().unwrap();
    assert_eq!(
      digit,
      Shortcut::new(Some(Modifiers::CONTROL | Modifiers::SHIFT), Code::Digit5)
    );
    assert!("Alt+F12".parse::<Shortcut>().is_ok());
    assert!("Ctrl+Alt+Backquote".parse::<Shortcut>().is_ok());
    assert!("Ctrl+Nothing".parse::<Shortcut>().is_err());
  }
}
