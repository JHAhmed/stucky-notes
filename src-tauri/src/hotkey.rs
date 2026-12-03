use serde::Serialize;
use std::sync::Mutex;
use tauri::{AppHandle, Manager, State};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut};
use tauri_plugin_store::StoreExt;

/// The new-note hotkey until you pick another in Settings. Accelerators use
/// KeyboardEvent.code names (KeyN, Digit5), which the plugin parses.
pub const DEFAULT: &str = "Ctrl+Alt+KeyN";

/// In order, for keyboards where the default types a letter with AltGr (ñ on
/// US-International). That keyboard usually types the capital with Shift too,
/// so the second one leaves out Ctrl+Alt.
const FALLBACKS: [&str; 2] = ["Ctrl+Alt+Shift+KeyN", "Alt+Shift+KeyN"];

#[derive(Clone, Serialize)]
pub struct Status {
  accelerator: String,
  /// False when another app holds the keys; Settings says so.
  registered: bool,
  /// What the keys also type on one of your keyboard layouts (AltGr), so
  /// Settings can warn that you can't type it while the hotkey is on.
  types: Option<String>,
}

/// What the keys would type instead, if anything (Windows only).
fn types(accelerator: &str) -> Option<String> {
  #[cfg(windows)]
  return crate::win32::altgr_text(accelerator);
  #[cfg(not(windows))]
  {
    let _ = accelerator;
    None
  }
}

/// The hotkey in use, kept by Tauri for the commands below.
pub struct Hotkey(Mutex<Status>);

/// At launch: the saved hotkey (or the default), registered if Windows allows.
pub fn register_saved(app: &AppHandle) {
  let accelerator = crate::settings::get(app, "hotkey")
    .and_then(|value| value.as_str().map(str::to_owned))
    .filter(|text| text.parse::<Shortcut>().is_ok())
    .unwrap_or_else(|| first_hotkey(app));
  // If another app owns the keys, carry on without them: the tray's New note
  // still works, and Settings shows the problem.
  let registered = match register(app, &accelerator) {
    Ok(()) => true,
    Err(error) => {
      log::warn!("Couldn't register {accelerator}: {error}");
      false
    }
  };
  let types = types(&accelerator);
  app.manage(Hotkey(Mutex::new(Status {
    accelerator,
    registered,
    types,
  })));
}

/// The saved keys you've already been told are taken, so the next launch
/// doesn't tell you again.
const WARNED: &str = "hotkeyWarned";

/// At launch, once the windows are up: if another app holds the hotkey, open
/// the Dashboard on Settings, where the shortcut row says so. Otherwise the
/// only sign is that line in Settings, which a new user never opens (D-21,
/// Q-23). Once for each set of keys: choosing new keys, or the other app
/// letting go, resets it.
pub fn warn_if_taken(app: &AppHandle) {
  let Some(status) = app
    .try_state::<Hotkey>()
    .and_then(|state| state.0.lock().ok().map(|status| status.clone()))
  else {
    return;
  };
  let warned =
    crate::settings::get(app, WARNED).and_then(|value| value.as_str().map(str::to_owned));
  let result = if status.registered {
    if warned.is_none() {
      return;
    }
    remember_warning(app, None)
  } else {
    if warned.as_deref() == Some(status.accelerator.as_str()) {
      return;
    }
    crate::app_windows::open_main(app, Some("settings"));
    remember_warning(app, Some(&status.accelerator))
  };
  if let Err(error) = result {
    log::warn!("Couldn't save the hotkey warning: {error}");
  }
}

fn remember_warning(app: &AppHandle, accelerator: Option<&str>) -> Result<(), String> {
  let store = app
    .store(crate::settings::FILE)
    .map_err(|e| e.to_string())?;
  match accelerator {
    Some(accelerator) => store.set(WARNED, accelerator),
    None => {
      store.delete(WARNED);
    }
  }
  store.save().map_err(|e| e.to_string())
}

/// The hotkey for someone who hasn't picked one: the default, unless it types
/// a letter on their keyboard. Then the first fallback that doesn't, saved so
/// every window shows it and it stays put if they add a keyboard later.
fn first_hotkey(app: &AppHandle) -> String {
  let picked = pick_hotkey(types);
  if picked != DEFAULT {
    log::info!("{DEFAULT} types a letter on this keyboard; using {picked} instead");
    if let Err(error) = save(app, picked) {
      log::warn!("Couldn't save the hotkey: {error}");
    }
  }
  picked.to_owned()
}

/// The default, unless `types` says it types something; then the first
/// fallback that doesn't. If every one does, the default anyway.
fn pick_hotkey(types: impl Fn(&str) -> Option<String>) -> &'static str {
  if types(DEFAULT).is_none() {
    return DEFAULT;
  }
  FALLBACKS
    .into_iter()
    .find(|keys| types(keys).is_none())
    .unwrap_or(DEFAULT)
}

fn save(app: &AppHandle, accelerator: &str) -> Result<(), String> {
  let store = app
    .store(crate::settings::FILE)
    .map_err(|e| e.to_string())?;
  store.set("hotkey", accelerator);
  store.save().map_err(|e| e.to_string())
}

/// The hotkey as people read it ("Ctrl+Alt+N"), for the tray menu. None
/// while another app holds it, so the menu doesn't offer keys that don't work.
pub fn shown(app: &AppHandle) -> Option<String> {
  let state = app.try_state::<Hotkey>()?;
  let status = state.0.lock().ok()?;
  status.registered.then(|| readable(&status.accelerator))
}

/// "Ctrl+Alt+KeyN" → "Ctrl+Alt+N", the way keysOf in src/lib/hotkey.ts shows it.
fn readable(accelerator: &str) -> String {
  accelerator
    .split('+')
    .map(|part| match part {
      "Backquote" => "`",
      "Minus" => "-",
      "Equal" => "=",
      "BracketLeft" => "[",
      "BracketRight" => "]",
      "Semicolon" => ";",
      "Quote" => "'",
      "Comma" => ",",
      "Period" => ".",
      "Slash" => "/",
      "Backslash" => "\\",
      other => other
        .strip_prefix("Key")
        .or_else(|| other.strip_prefix("Digit"))
        .unwrap_or(other),
    })
    .collect::<Vec<_>>()
    .join("+")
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
pub fn set_hotkey(
  app: AppHandle,
  state: State<Hotkey>,
  accelerator: String,
) -> Result<Status, String> {
  let mut status = state.0.lock().map_err(|e| e.to_string())?;
  let _ = app.global_shortcut().unregister_all();
  if let Err(error) = register(&app, &accelerator) {
    log::warn!("Couldn't register {accelerator}: {error}");
    if status.registered {
      let _ = register(&app, &status.accelerator);
    }
    return Err(error);
  }
  save(&app, &accelerator)?;
  *status = Status {
    types: types(&accelerator),
    accelerator,
    registered: true,
  };
  let saved = status.clone();
  drop(status);
  if let Err(error) = crate::tray::refresh(&app) {
    log::warn!("Couldn't update the tray menu: {error}");
  }
  Ok(saved)
}

/// Settings is recording a new hotkey: let the current keys through to it (N-12).
#[tauri::command]
pub fn pause_hotkey(app: AppHandle) {
  if let Err(error) = app.global_shortcut().unregister_all() {
    log::warn!("Couldn't pause the hotkey: {error}");
  }
}

/// Recording is over: the hotkey in use (perhaps a new one) works again.
#[tauri::command]
pub fn resume_hotkey(app: AppHandle) {
  resume(&app);
}

/// Also when the Dashboard closes, since closing it mid-recording gives its
/// page no chance to ask (A-04). If another app took the keys meanwhile, the
/// status says so, for Settings and the tray.
pub fn resume(app: &AppHandle) {
  let state = app.state::<Hotkey>();
  let Ok(mut status) = state.0.lock() else {
    return;
  };
  // Cleared first: set_hotkey may have registered the new keys already.
  let _ = app.global_shortcut().unregister_all();
  let result = register(app, &status.accelerator);
  // Not again on every close while another app has them.
  if status.registered
    && let Err(error) = &result
  {
    log::warn!("Couldn't resume {}: {error}", status.accelerator);
  }
  let changed = status.registered != result.is_ok();
  status.registered = result.is_ok();
  drop(status);
  if changed && let Err(error) = crate::tray::refresh(app) {
    log::warn!("Couldn't update the tray menu: {error}");
  }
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

  #[test]
  fn the_default_hotkey_unless_it_types_a_letter() {
    // A US keyboard: Ctrl+Alt+N types nothing.
    assert_eq!(pick_hotkey(|_| None), DEFAULT);
    // US-International: Ctrl+Alt+N is AltGr+N, ñ. So is Ctrl+Alt+Shift+N (Ñ).
    let international = |keys: &str| keys.starts_with("Ctrl+Alt").then(|| "ñ".to_owned());
    assert_eq!(pick_hotkey(international), "Alt+Shift+KeyN");
    // Only the default types something.
    assert_eq!(
      pick_hotkey(|keys: &str| (keys == DEFAULT).then(|| "ñ".to_owned())),
      FALLBACKS[0]
    );
    // Everything types: keep the default rather than nothing.
    assert_eq!(pick_hotkey(|_| Some("x".to_owned())), DEFAULT);
  }

  #[test]
  fn fallbacks_are_hotkeys_the_recorder_could_make() {
    for keys in FALLBACKS {
      assert!(keys.parse::<Shortcut>().is_ok(), "{keys}");
    }
    // The last one has no AltGr, so it never types a letter.
    assert_eq!(types(FALLBACKS[1]), None);
  }

  #[test]
  fn shows_accelerators_the_way_people_read_them() {
    assert_eq!(readable(DEFAULT), "Ctrl+Alt+N");
    assert_eq!(readable("Ctrl+Shift+Digit5"), "Ctrl+Shift+5");
    assert_eq!(readable("Ctrl+Alt+Backquote"), "Ctrl+Alt+`");
    assert_eq!(readable("Alt+F12"), "Alt+F12");
  }
}
