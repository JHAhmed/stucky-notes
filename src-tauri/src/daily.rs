//! Daily backups (R-04): one file a day in a folder you picked, keeping the
//! last 7. Rust keeps the folder and the schedule, and names and deletes the
//! files. The notes come from the backup chore, since Rust never touches the
//! database. No page sends a path.

use std::fs::{self, File};
use std::io::{self, Write};
use std::path::Path;
use std::sync::{Mutex, MutexGuard, PoisonError};
use std::thread;
use std::time::Duration;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager, WebviewWindow};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_store::StoreExt;

use crate::files::{Doing, plain};
use crate::wake::now;

/// Dev runs share settings.json with the installed app, so they keep their
/// own folder and file name: test notes never replace the real backups.
const KIND: &str = if tauri::is_dev() {
  "stucky-notes-dev-daily"
} else {
  "stucky-notes-daily"
};

const KEEP: usize = 7;
/// After a try that didn't work, or never answered.
const RETRY_MS: i64 = 60 * 60 * 1000;
const DAY_MS: i64 = 24 * 60 * 60 * 1000;

/// What settings.json remembers. Only Rust writes it.
#[derive(Clone, Debug, Deserialize, Serialize)]
struct Saved {
  folder: String,
  /// When the last backup was written, in milliseconds since 1970.
  last: Option<i64>,
  /// JS's getTimezoneOffset() then: the minutes to add to local time for UTC.
  offset: i64,
}

/// "2026-12-02", and nothing that could change a file's folder.
fn is_day(text: &str) -> bool {
  text.len() == 10
    && text.bytes().enumerate().all(|(i, b)| match i {
      4 | 7 => b == b'-',
      _ => b.is_ascii_digit(),
    })
}

/// "stucky-notes-daily-MYPC-". The PC's name is there because the folder may
/// be synced: two PCs sharing one don't overwrite or delete each other's.
fn prefix(pc: Option<String>) -> String {
  let pc: String = pc
    .unwrap_or_default()
    .chars()
    .filter(|c| c.is_alphanumeric() || matches!(c, '-' | '_'))
    .collect();
  let pc = if pc.is_empty() { "pc" } else { &pc };
  format!("{KIND}-{pc}-")
}

/// The files to delete, newest first: ours past the newest KEEP. `kept` is
/// the one just written, which stays whatever its date says.
fn extra(names: Vec<String>, prefix: &str, kept: &str) -> Vec<String> {
  let mut ours: Vec<String> = names
    .into_iter()
    .filter(|name| name != kept)
    .filter(|name| {
      name
        .strip_prefix(prefix)
        .and_then(|rest| rest.strip_suffix(".json"))
        .is_some_and(is_day)
    })
    .collect();
  // Only the date differs, so the names sort by day.
  ours.sort_by(|a, b| b.cmp(a));
  ours.split_off(ours.len().min(KEEP - 1))
}

/// Writes the day's file, then deletes the ones past the last 7. It's written
/// beside itself and renamed, so a crash never leaves half a backup.
fn write(folder: &Path, prefix: &str, day: &str, contents: &str) -> io::Result<()> {
  let name = format!("{prefix}{day}.json");
  let part = folder.join(format!("{name}.part"));
  let written = File::create(&part)
    .and_then(|mut file| {
      file.write_all(contents.as_bytes())?;
      file.sync_all()
    })
    .and_then(|()| fs::rename(&part, folder.join(&name)));
  if let Err(error) = written {
    let _ = fs::remove_file(&part);
    return Err(error);
  }
  // The new backup is safe. Not tidying up is only worth a log line.
  let names = match fs::read_dir(folder) {
    Ok(entries) => entries
      .filter_map(|entry| entry.ok()?.file_name().into_string().ok())
      .collect(),
    Err(error) => {
      log::warn!("Couldn't list the old backups: {error}");
      return Ok(());
    }
  };
  for old in extra(names, prefix, &name) {
    if let Err(error) = fs::remove_file(folder.join(&old)) {
      log::warn!("Couldn't delete the old backup {old}: {error}");
    }
  }
  Ok(())
}

/// The local day, counted from 1970.
fn day_of(ms: i64, offset: i64) -> i64 {
  (ms - offset * 60_000).div_euclid(DAY_MS)
}

/// No backup yet on this local day, and no failed try within the last hour.
fn due(saved: &Saved, tried: Option<i64>, now: i64) -> bool {
  let done = saved
    .last
    .is_some_and(|last| day_of(last, saved.offset) == day_of(now, saved.offset));
  let waiting = tried.is_some_and(|at| (at..at + RETRY_MS).contains(&now));
  !done && !waiting
}

/// Its name in settings.json. Dev runs have their own (see KIND).
const KEY: &str = if tauri::is_dev() {
  "dailyBackupDev"
} else {
  "dailyBackup"
};

const CHECK_EVERY: Duration = Duration::from_secs(60);

/// What this run of the app knows. Its lock also covers the saved folder, so
/// turning backups off can't cross with a save that's finishing.
#[derive(Default)]
pub struct Daily(Mutex<Tries>);

#[derive(Default)]
struct Tries {
  /// The last try, if it hasn't worked.
  tried: Option<i64>,
  problem: Option<String>,
}

/// What Settings and the sidebar show.
#[derive(Clone, Serialize)]
pub struct Status {
  folder: Option<String>,
  last: Option<i64>,
  problem: Option<String>,
}

fn lock(daily: &Daily) -> MutexGuard<'_, Tries> {
  daily.0.lock().unwrap_or_else(PoisonError::into_inner)
}

fn saved(app: &AppHandle) -> Option<Saved> {
  serde_json::from_value(crate::settings::get(app, KEY)?).ok()
}

/// None turns daily backups off.
fn remember(app: &AppHandle, saved: Option<&Saved>) -> Result<(), String> {
  let store = app
    .store(crate::settings::FILE)
    .map_err(|e| e.to_string())?;
  match saved {
    Some(saved) => {
      let value = serde_json::to_value(saved).map_err(|e| e.to_string())?;
      store.set(KEY, value);
    }
    None => {
      store.delete(KEY);
    }
  }
  store.save().map_err(|e| e.to_string())
}

fn status(app: &AppHandle, tries: &Tries) -> Status {
  let saved = saved(app);
  Status {
    last: saved.as_ref().and_then(|saved| saved.last),
    folder: saved.map(|saved| saved.folder),
    problem: tries.problem.clone(),
  }
}

fn announce(app: &AppHandle, tries: &Tries) {
  if let Err(error) = app.emit("backup:status", status(app, tries)) {
    log::warn!("Couldn't announce the backup status: {error}");
  }
}

/// Runs the backup chore if one is due. It answers with save_daily_backup, or
/// chore_failed is called. Either way a failed try waits an hour for the next.
fn back_up_if_due(app: &AppHandle, tries: &mut Tries) {
  let now = now();
  if saved(app).is_some_and(|saved| due(&saved, tries.tried, now))
    && crate::chores::run(app, "backup")
  {
    tries.tried = Some(now);
  }
}

pub fn watch(app: &AppHandle) {
  app.manage(Daily::default());
  let app = app.clone();
  thread::spawn(move || {
    loop {
      // Sleeping first keeps it out of the way of launch.
      thread::sleep(CHECK_EVERY);
      back_up_if_due(&app, &mut lock(&app.state::<Daily>()));
    }
  });
}

// The commands are async, which runs them off the main thread: the lock may
// be held while a slow network folder is written to.

#[tauri::command]
pub async fn daily_status(app: AppHandle) -> Status {
  let daily = app.state::<Daily>();
  let tries = lock(&daily);
  status(&app, &tries)
}

/// Asks for the folder, saves it, and backs up straight away. Nothing changes
/// if you cancel.
#[tauri::command]
pub async fn choose_daily_folder(app: AppHandle, window: WebviewWindow) -> Result<(), String> {
  let Some(picked) = app
    .dialog()
    .file()
    .set_parent(&window)
    .blocking_pick_folder()
  else {
    return Ok(());
  };
  let folder = picked.into_path().map_err(|e| e.to_string())?;
  let chosen = Saved {
    folder: folder.to_string_lossy().into_owned(),
    last: None,
    offset: 0,
  };
  let daily = app.state::<Daily>();
  let mut tries = lock(&daily);
  remember(&app, Some(&chosen))?;
  *tries = Tries::default();
  announce(&app, &tries);
  back_up_if_due(&app, &mut tries);
  Ok(())
}

/// The files already written stay.
#[tauri::command]
pub async fn stop_daily_backups(app: AppHandle) -> Result<(), String> {
  let daily = app.state::<Daily>();
  let mut tries = lock(&daily);
  remember(&app, None)?;
  *tries = Tries::default();
  announce(&app, &tries);
  Ok(())
}

/// The backup chore's notes. `day` and `offset` are the PC's local day, which
/// only JS knows.
#[tauri::command]
pub async fn save_daily_backup(
  app: AppHandle,
  contents: String,
  day: String,
  offset: i64,
) -> Result<(), String> {
  if !is_day(&day) {
    return Err("Bad day".to_owned());
  }
  let daily = app.state::<Daily>();
  let mut tries = lock(&daily);
  // Turned off while the chore ran.
  let Some(saved) = saved(&app) else {
    return Ok(());
  };
  let prefix = prefix(std::env::var("COMPUTERNAME").ok());
  let result = write(Path::new(&saved.folder), &prefix, &day, &contents)
    .map_err(|e| plain(&e, Doing::Save))
    .and_then(|()| {
      let saved = Saved {
        last: Some(now()),
        offset,
        ..saved
      };
      remember(&app, Some(&saved)).map_err(|e| format!("Something went wrong: {e}."))
    });
  match result {
    Ok(()) => *tries = Tries::default(),
    Err(problem) => {
      log::warn!("The daily backup failed: {problem}");
      tries.problem = Some(problem);
    }
  }
  announce(&app, &tries);
  Ok(())
}

/// The backup chore failed or never finished (chores.rs, which logs why).
/// Says so, unless today's backup was written anyway (a slow network folder
/// can outlast the chore's time limit) or backups are off by now.
pub fn chore_failed(app: &AppHandle) {
  let daily = app.state::<Daily>();
  let mut tries = lock(&daily);
  if saved(app).is_some_and(|saved| due(&saved, None, now())) {
    tries.problem = Some("The backup didn't finish.".to_owned());
    announce(app, &tries);
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  const P: &str = "stucky-notes-daily-PC-";

  fn name(day: &str) -> String {
    format!("{P}{day}.json")
  }

  fn saved(last: Option<i64>, offset: i64) -> Saved {
    Saved {
      folder: "x".to_owned(),
      last,
      offset,
    }
  }

  #[test]
  fn a_day_is_only_digits_and_dashes() {
    assert!(is_day("2026-12-02"));
    for bad in ["", "2026-12-2", "2026/12/02", "2026-12-02 ", r"..\..\abcd"] {
      assert!(!is_day(bad), "{bad:?} should be refused");
    }
  }

  #[test]
  fn the_pc_name_is_safe_in_a_file_name() {
    assert!(prefix(Some("DESKTOP-A1".to_owned())).ends_with("-daily-DESKTOP-A1-"));
    assert!(prefix(Some(r"a\b:c".to_owned())).ends_with("-daily-abc-"));
    assert!(prefix(None).ends_with("-daily-pc-"));
  }

  #[test]
  fn keeps_the_newest_seven() {
    let names = (1..=9).map(|n| name(&format!("2026-12-0{n}"))).collect();
    assert_eq!(
      extra(names, P, &name("2026-12-09")),
      vec![name("2026-12-02"), name("2026-12-01")]
    );
  }

  #[test]
  fn never_deletes_the_new_one_or_anyone_elses() {
    // Eight written while the clock was a year ahead, then today's.
    let mut names: Vec<_> = (1..=8).map(|n| name(&format!("2027-12-0{n}"))).collect();
    names.push(name("2026-12-02"));
    for other in [
      "stucky-notes-backup-2026-01-01.json",
      "stucky-notes-daily-PC-2-2026-01-01.json",
      "stucky-notes-daily-PC-2026-01-01 (1).json",
      "stucky-notes-daily-PC-2026-01-01.json.part",
      "holiday.json",
    ] {
      names.push(other.to_owned());
    }
    assert_eq!(
      extra(names, P, &name("2026-12-02")),
      vec![name("2027-12-02"), name("2027-12-01")]
    );
  }

  #[test]
  fn writes_replaces_and_rotates() {
    let folder = std::env::temp_dir().join(format!("stucky-test-{}", uuid::Uuid::new_v4()));
    fs::create_dir(&folder).unwrap();
    fs::write(folder.join("mine.json"), "mine").unwrap();
    for n in 1..=8 {
      write(&folder, P, &format!("2026-12-0{n}"), "old").unwrap();
    }
    write(&folder, P, "2026-12-08", "new").unwrap();
    let mut names: Vec<_> = fs::read_dir(&folder)
      .unwrap()
      .map(|entry| entry.unwrap().file_name().into_string().unwrap())
      .collect();
    names.sort();
    let mut expected = vec!["mine.json".to_owned()];
    expected.extend((2..=8).map(|n| name(&format!("2026-12-0{n}"))));
    assert_eq!(names, expected);
    let latest = fs::read_to_string(folder.join(name("2026-12-08"))).unwrap();
    assert_eq!(latest, "new");
    fs::remove_dir_all(&folder).unwrap();
  }

  #[test]
  fn a_missing_folder_is_an_error_not_a_new_folder() {
    let folder = std::env::temp_dir().join(format!("stucky-test-{}", uuid::Uuid::new_v4()));
    let error = write(&folder, P, "2026-12-02", "x").unwrap_err();
    assert_eq!(error.kind(), io::ErrorKind::NotFound);
    assert!(!folder.exists());
  }

  #[test]
  fn due_once_each_local_day() {
    let hour = 60 * 60 * 1000;
    let day = 24 * hour;
    assert!(due(&saved(None, 0), None, 10 * day));
    let utc = saved(Some(10 * day + hour), 0);
    assert!(!due(&utc, None, 10 * day + 23 * hour));
    assert!(due(&utc, None, 11 * day));
    // India is UTC+5:30, so getTimezoneOffset() is -330: the day turns at 18:30 UTC.
    let india = saved(Some(10 * day + hour), -330);
    assert!(!due(&india, None, 10 * day + 18 * hour));
    assert!(due(&india, None, 10 * day + 19 * hour));
  }

  #[test]
  fn a_failed_try_waits_an_hour() {
    let never = saved(None, 0);
    assert!(!due(&never, Some(1_000), 1_000 + RETRY_MS - 1));
    assert!(due(&never, Some(1_000), 1_000 + RETRY_MS));
    // The clock went back: don't wait for it to catch up.
    assert!(due(&never, Some(1_000), 500));
  }
}
