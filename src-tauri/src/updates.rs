use std::{sync::Mutex, thread, time::Duration};
use tauri::{AppHandle, Manager};
use tauri_plugin_updater::{Update, UpdaterExt};

/// A downloaded update, waiting for "Restart to update" in the tray.
#[derive(Default)]
struct Pending(Mutex<Option<(Update, Vec<u8>)>>);

const CHECK_EVERY: Duration = Duration::from_secs(6 * 60 * 60);

/// Checks for a new version at launch and every 6 hours. Once one is
/// downloaded, the tray offers it and the checks stop.
pub fn watch(app: &AppHandle) {
  app.manage(Pending::default());
  // Dev builds never update.
  if cfg!(debug_assertions) {
    return;
  }
  let app = app.clone();
  thread::spawn(move || {
    loop {
      match tauri::async_runtime::block_on(fetch(&app)) {
        Ok(true) => return,
        Ok(false) => {}
        // Offline, or GitHub is down: try again next time.
        Err(error) => log::warn!("Couldn't check for updates: {error}"),
      }
      thread::sleep(CHECK_EVERY);
    }
  });
}

/// True once an update is downloaded and offered.
async fn fetch(app: &AppHandle) -> tauri_plugin_updater::Result<bool> {
  let Some(update) = app.updater()?.check().await? else {
    return Ok(false);
  };
  // download() also checks the signature against the key in tauri.conf.json.
  let bytes = update.download(|_, _| {}, || {}).await?;
  let version = update.version.clone();
  if let Ok(mut pending) = app.state::<Pending>().0.lock() {
    *pending = Some((update, bytes));
  }
  if let Err(error) = crate::tray::offer_update(app, &version) {
    log::warn!("Couldn't offer the update: {error}");
  }
  Ok(true)
}

/// "Restart to update": save every note, then run the installer. On Windows
/// the installer closes the app and starts the new version.
pub fn install(app: &AppHandle) {
  let taken = app
    .state::<Pending>()
    .0
    .lock()
    .ok()
    .and_then(|mut pending| pending.take());
  let Some((update, bytes)) = taken else {
    return;
  };
  let app = app.clone();
  thread::spawn(move || {
    crate::notes::save_all(&app);
    if let Err(error) = update.install(bytes) {
      log::warn!("Couldn't install the update: {error}");
    }
  });
}
