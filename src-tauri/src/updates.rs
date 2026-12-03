use std::{
  sync::{
    Mutex,
    atomic::{AtomicBool, Ordering},
  },
  thread,
  time::Duration,
};

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_updater::{Update, UpdaterExt};

/// Where updating stands. Settings → About and the Dashboard sidebar show it,
/// and hear about every change through the `update:status` event.
#[derive(Clone, Debug, Default, PartialEq, Serialize)]
#[serde(tag = "state", rename_all = "camelCase")]
pub enum Status {
  /// Dev builds never update.
  Off,
  /// No check has finished since launch.
  #[default]
  Unknown,
  Checking,
  UpToDate,
  /// Downloaded and verified. It installs on Restart, or when you Quit.
  #[serde(rename_all = "camelCase")]
  Ready {
    version: String,
    /// The last install didn't finish: UAC was declined, say, or antivirus
    /// took the installer.
    install_failed: bool,
  },
  /// Only a check you asked for reports this; the background checks stay quiet.
  Failed,
}

#[derive(Default)]
struct Updates {
  pending: Mutex<Option<(Update, Vec<u8>)>>,
  status: Mutex<Status>,
  // One check at a time: the 6-hour loop and "Check for updates" share it.
  checking: AtomicBool,
}

const CHECK_EVERY: Duration = Duration::from_secs(6 * 60 * 60);
// For the check and the download together; a stalled connection gives up.
const TIMEOUT: Duration = Duration::from_secs(5 * 60);

/// Checks for a new version at launch and every 6 hours, for as long as the
/// app runs. A newer release replaces one already waiting.
pub fn watch(app: &AppHandle) {
  app.manage(Updates::default());
  if cfg!(debug_assertions) {
    set_status(app, Status::Off);
    return;
  }
  let app = app.clone();
  thread::spawn(move || {
    loop {
      tauri::async_runtime::block_on(check(&app, false));
      thread::sleep(CHECK_EVERY);
    }
  });
}

pub fn status(app: &AppHandle) -> Status {
  app
    .state::<Updates>()
    .status
    .lock()
    .map(|status| status.clone())
    .unwrap_or_default()
}

/// The version waiting to install, for the tray. None before watch() runs.
pub fn ready_version(app: &AppHandle) -> Option<String> {
  let updates = app.try_state::<Updates>()?;
  let status = updates.status.lock().ok()?;
  match &*status {
    Status::Ready { version, .. } => Some(version.clone()),
    _ => None,
  }
}

fn set_status(app: &AppHandle, status: Status) {
  if let Ok(mut current) = app.state::<Updates>().status.lock() {
    *current = status.clone();
  }
  if let Err(error) = crate::tray::refresh(app) {
    log::warn!("Couldn't show the update in the tray: {error}");
  }
  if let Err(error) = app.emit("update:status", status) {
    log::warn!("Couldn't announce the update status: {error}");
  }
}

fn pending_version(app: &AppHandle) -> Option<String> {
  let updates = app.state::<Updates>();
  let pending = updates.pending.lock().ok()?;
  pending.as_ref().map(|(update, _)| update.version.clone())
}

/// One check, and a download if it finds something new. `asked` is true when
/// you pressed "Check for updates", so a failure is worth showing.
async fn check(app: &AppHandle, asked: bool) {
  let updates = app.state::<Updates>();
  if updates.checking.swap(true, Ordering::SeqCst) {
    return;
  }
  let waiting = pending_version(app);
  if waiting.is_none() {
    set_status(app, Status::Checking);
  }
  let result = fetch(app, waiting.as_deref()).await;
  updates.checking.store(false, Ordering::SeqCst);
  if let Err(error) = &result {
    // Offline, or GitHub is down: the next check tries again.
    log::warn!("Couldn't check for updates: {error}");
  }
  if let Some(status) = status_after(result.map_err(|_| ()), waiting.is_some(), asked) {
    set_status(app, status);
  }
}

/// What a finished check changes the status to, or None to leave it. A
/// version already waiting stays waiting unless something newer came.
fn status_after(found: Result<Option<String>, ()>, waiting: bool, asked: bool) -> Option<Status> {
  match found {
    Ok(Some(version)) => Some(Status::Ready {
      version,
      install_failed: false,
    }),
    Ok(None) | Err(()) if waiting => None,
    Ok(None) => Some(Status::UpToDate),
    // Only a check you asked for says it failed.
    Err(()) if asked => Some(Status::Failed),
    Err(()) => Some(Status::Unknown),
  }
}

/// The version now waiting, if this check downloaded a new one.
async fn fetch(
  app: &AppHandle,
  waiting: Option<&str>,
) -> tauri_plugin_updater::Result<Option<String>> {
  let updater = app.updater_builder().timeout(TIMEOUT).build()?;
  let Some(update) = updater.check().await? else {
    return Ok(None);
  };
  if waiting == Some(update.version.as_str()) {
    return Ok(None);
  }
  // download() also checks the signature against the key in tauri.conf.json.
  let bytes = update.download(|_, _| {}, || {}).await?;
  let version = update.version.clone();
  if let Ok(mut pending) = app.state::<Updates>().pending.lock() {
    *pending = Some((update, bytes));
  }
  Ok(Some(version))
}

/// "Check for updates" in Settings. Resolves once the check, and any
/// download, is done.
#[tauri::command]
pub async fn check_for_updates(app: AppHandle) -> Status {
  if !cfg!(debug_assertions) {
    check(&app, true).await;
  }
  status(&app)
}

#[tauri::command]
pub fn update_status(app: AppHandle) -> Status {
  status(&app)
}

/// "Restart to update" in the tray, the sidebar or Settings.
#[tauri::command]
pub fn install_update(app: AppHandle) {
  thread::spawn(move || {
    crate::notes::save_all(&app);
    install(&app, true);
  });
}

/// Runs a waiting update's installer, which ends this process. With `restart`,
/// the new version starts afterwards. Returns only if there was nothing to
/// install, or the installer couldn't start. Call save_all first.
pub fn install(app: &AppHandle, restart: bool) {
  let taken = app
    .state::<Updates>()
    .pending
    .lock()
    .ok()
    .and_then(|mut pending| pending.take());
  let Some((update, bytes)) = taken else {
    return;
  };
  let update = update.restart_after_install(restart);
  // install() exits with process::exit, which skips the tray icon's cleanup
  // and would leave a ghost icon until you hover over it.
  let tray = app.tray_by_id("main");
  if let Some(tray) = &tray {
    let _ = tray.set_visible(false);
  }
  // process::exit also skips the database's clean close, so write the WAL
  // into notes.db now (src/database.rs).
  crate::database::checkpoint(app);
  let Err(error) = update.install(&bytes) else {
    return;
  };
  log::warn!("Couldn't install the update: {error}");
  if let Some(tray) = &tray {
    let _ = tray.set_visible(true);
  }
  // Keep it, so Restart can try again.
  let version = update.version.clone();
  if let Ok(mut pending) = app.state::<Updates>().pending.lock() {
    *pending = Some((update, bytes));
  }
  set_status(
    app,
    Status::Ready {
      version,
      install_failed: true,
    },
  );
}

#[cfg(test)]
mod tests {
  use super::*;

  fn ready(version: &str) -> Option<Status> {
    Some(Status::Ready {
      version: version.to_owned(),
      install_failed: false,
    })
  }

  #[test]
  fn a_new_version_is_ready() {
    assert_eq!(
      status_after(Ok(Some("1.2.0".into())), false, false),
      ready("1.2.0")
    );
    assert_eq!(
      status_after(Ok(Some("1.2.1".into())), true, false),
      ready("1.2.1")
    );
  }

  #[test]
  fn nothing_new_is_up_to_date_unless_one_is_waiting() {
    assert_eq!(status_after(Ok(None), false, true), Some(Status::UpToDate));
    assert_eq!(status_after(Ok(None), true, true), None);
  }

  #[test]
  fn a_failure_shows_only_when_you_asked() {
    assert_eq!(status_after(Err(()), false, true), Some(Status::Failed));
    assert_eq!(status_after(Err(()), false, false), Some(Status::Unknown));
    // The waiting update is still good.
    assert_eq!(status_after(Err(()), true, true), None);
  }
}
