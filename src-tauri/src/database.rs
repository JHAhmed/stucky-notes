//! Keeps notes.db itself up to date.
//!
//! In WAL mode SQLite writes each change to notes.db-wal first and copies the
//! changes into notes.db only at a checkpoint. On its own that happens when the
//! WAL grows large or the last connection closes cleanly. A small database
//! rarely grows the WAL that far, and a killed process or the updater's
//! process::exit never closes cleanly, so a note's changes could stay in
//! notes.db-wal for days. If that file is lost, so are they: that's how the
//! owner's notes went missing on 2026-11-30 (the 1.1 chunk 6 plan).
//!
//! So the app checkpoints at launch, every few minutes, and before it quits
//! or restarts to update. A lost WAL then costs a few minutes at most.
//! The pool belongs to tauri-plugin-sql; this only borrows it.

use std::time::Duration;
use tauri::{AppHandle, Manager};
use tauri_plugin_sql::{DbInstances, DbPool};

const EVERY: Duration = Duration::from_secs(5 * 60);

/// Copies everything in notes.db-wal into notes.db and empties the WAL.
/// Waits for it. Safe to call from any thread outside the async runtime.
pub fn checkpoint(app: &AppHandle) {
  tauri::async_runtime::block_on(checkpoint_async(app));
}

async fn checkpoint_async(app: &AppHandle) {
  let Some(instances) = app.try_state::<DbInstances>() else {
    return;
  };
  let instances = instances.0.read().await;
  let Some(DbPool::Sqlite(pool)) = instances.get(crate::DATABASE) else {
    return;
  };
  // TRUNCATE also empties the WAL file, so nothing is left in it to lose.
  // The row is (busy, frames in the WAL, frames copied).
  match sqlx::query_as::<_, (i64, i64, i64)>("PRAGMA wal_checkpoint(TRUNCATE)")
    .fetch_one(pool)
    .await
  {
    Ok((0, _, _)) => {}
    // A reader was mid-query; what it allowed is copied, the rest next time.
    Ok((_, log, copied)) => log::info!("Checkpoint busy: copied {copied} of {log} WAL frames"),
    Err(error) => log::warn!("Couldn't checkpoint the database: {error}"),
  }
}

/// At launch: write any leftover WAL into notes.db, then keep doing it.
pub fn watch(app: &AppHandle) {
  let app = app.clone();
  std::thread::spawn(move || {
    loop {
      checkpoint(&app);
      std::thread::sleep(EVERY);
    }
  });
}
