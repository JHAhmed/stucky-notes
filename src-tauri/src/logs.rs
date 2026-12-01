use log::LevelFilter;
use tauri::{AppHandle, Manager};
use tauri_plugin_log::{RotationStrategy, Target, TargetKind};
use tauri_plugin_opener::OpenerExt;

/// Every build logs to a file in the app's log folder
/// (%LOCALAPPDATA%\studio.wurks.stuckynotes\logs), so a bug report from an
/// installed copy has something to go on. Release builds keep warnings and
/// errors only, in at most two 1 MB files. Dev builds also print to the
/// terminal, and keep info lines too.
pub fn start(app: &AppHandle) -> tauri::Result<()> {
  let file = Target::new(TargetKind::LogDir { file_name: None });
  let builder = tauri_plugin_log::Builder::new()
    .clear_targets()
    .target(file)
    .max_file_size(1_000_000)
    .rotation_strategy(RotationStrategy::KeepSome(1));
  let builder = if cfg!(debug_assertions) {
    builder
      .target(Target::new(TargetKind::Stdout))
      .level(LevelFilter::Info)
  } else {
    builder.level(LevelFilter::Warn)
  };
  app.plugin(builder.build())?;

  // A panic on any thread lands in the log, then behaves as it always did.
  let default = std::panic::take_hook();
  std::panic::set_hook(Box::new(move |info| {
    log::error!("Panic: {info}");
    default(info);
  }));
  Ok(())
}

/// Errors from the windows' JavaScript: failed saves and other rejected
/// promises nobody awaited (see +layout.svelte).
#[tauri::command]
pub fn report_error(window: tauri::Window, message: String) {
  log::warn!("[{}] {message}", window.label());
}

/// "Open log folder" in Settings → About.
#[tauri::command]
pub fn open_log_folder(app: AppHandle) -> Result<(), String> {
  let dir = app.path().app_log_dir().map_err(|e| e.to_string())?;
  app
    .opener()
    .open_path(dir.to_string_lossy(), None::<&str>)
    .map_err(|e| e.to_string())
}

/// The app couldn't start: say so, rather than vanish before the tray icon
/// appears.
pub fn fail_to_start(error: &tauri::Error) -> ! {
  log::error!("Couldn't start: {error}");
  #[cfg(windows)]
  {
    use windows::Win32::UI::WindowsAndMessaging::{MB_ICONERROR, MB_OK, MessageBoxW};
    use windows::core::HSTRING;
    let text = HSTRING::from(format!("Stucky Notes couldn't start.\n\n{error}"));
    unsafe {
      MessageBoxW(
        None,
        &text,
        &HSTRING::from("Stucky Notes"),
        MB_OK | MB_ICONERROR,
      );
    }
  }
  std::process::exit(1);
}
