use serde_json::Value;
use tauri::{AppHandle, Runtime, Theme};
use tauri_plugin_store::StoreExt;

/// The settings file, shared with every window through the store plugin
/// (src/lib/settings.ts). Rust and JS get the same copy in memory.
pub const FILE: &str = "settings.json";

/// A saved setting, or None if it's missing or the store can't be read.
pub fn get<R: Runtime>(app: &AppHandle<R>, key: &str) -> Option<Value> {
  app.store(FILE).ok()?.get(key)
}

/// True once the welcome window has made its sample note (src/routes/welcome).
pub fn welcomed<R: Runtime>(app: &AppHandle<R>) -> bool {
  get(app, "welcomed")
    .and_then(|value| value.as_bool())
    .unwrap_or(false)
}

/// The theme setting as Tauri's: None follows Windows.
pub fn theme_of(setting: Option<&str>) -> Option<Theme> {
  match setting {
    Some("light") => Some(Theme::Light),
    Some("dark") => Some(Theme::Dark),
    _ => None,
  }
}

/// At launch: every window's native parts follow the saved theme.
pub fn apply_saved_theme<R: Runtime>(app: &AppHandle<R>) {
  let saved = get(app, "theme");
  app.set_theme(theme_of(saved.as_ref().and_then(Value::as_str)));
}

/// Settings' theme picker: every window's native parts (title bar,
/// scrollbars, WebView2's light or dark preference) follow it, and the
/// Dashboard's title bar re-tints. The page saves the setting itself.
#[tauri::command]
pub fn set_theme(app: AppHandle, theme: String) {
  app.set_theme(theme_of(Some(&theme)));
  crate::app_windows::retint(&app);
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn system_and_unknown_follow_windows() {
    assert_eq!(theme_of(Some("light")), Some(Theme::Light));
    assert_eq!(theme_of(Some("dark")), Some(Theme::Dark));
    assert_eq!(theme_of(Some("system")), None);
    assert_eq!(theme_of(Some("blue")), None);
    assert_eq!(theme_of(None), None);
  }
}
