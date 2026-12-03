use tauri::{Manager, RunEvent};
use tauri_plugin_global_shortcut::ShortcutState;
use tauri_plugin_sql::{Migration, MigrationKind};

mod app_windows;
mod chores;
mod daily;
mod database;
mod files;
mod hotkey;
mod logs;
mod monitors;
mod notes;
mod settings;
mod show_desktop;
mod snap;
mod tray;
mod updates;
mod wake;
#[cfg(windows)]
mod win32;
#[cfg(windows)]
mod woken;

// Schema versions, applied in order. The plugin records which versions a
// database has had, so each runs once. include_str! copies the SQL file into
// the app at compile time.
fn migrations() -> Vec<Migration> {
  vec![
    Migration {
      version: 1,
      description: "create notes",
      sql: include_str!("../migrations/0001_create_notes.sql"),
      kind: MigrationKind::Up,
    },
    Migration {
      version: 2,
      description: "edited_at and hide_completed",
      sql: include_str!("../migrations/0002_edited_and_hide_completed.sql"),
      kind: MigrationKind::Up,
    },
    Migration {
      version: 3,
      description: "title, wake_at and position",
      sql: include_str!("../migrations/0003_title_wake_and_position.sql"),
      kind: MigrationKind::Up,
    },
  ]
}

// A dev run (`bun tauri dev`) keeps its own database next to the real one:
// a branch's new migration mustn't upgrade notes.db, or the installed app
// refuses it at startup. src/lib/db.ts picks the same name.
pub(crate) const DATABASE: &str = if tauri::is_dev() {
  "sqlite:notes-dev.db"
} else {
  "sqlite:notes.db"
};

/// Start with Windows. The installed app keeps the plugin's default entry
/// name; a dev run gets its own, so it never repoints the real one (C-17).
fn autostart() -> tauri::plugin::TauriPlugin<tauri::Wry> {
  let builder = tauri_plugin_autostart::Builder::new();
  if tauri::is_dev() {
    builder.app_name("Stucky Notes (dev)").build()
  } else {
    builder.build()
  }
}

/// Start with Windows saves the exe's path when you turn it on. If the app
/// has moved since (a reinstall elsewhere), the entry still says "on" but
/// points at nothing, so write the current path again (C-17).
fn refresh_autostart(app: &tauri::AppHandle) {
  use tauri_plugin_autostart::ManagerExt;
  let autolaunch = app.autolaunch();
  if autolaunch.is_enabled().unwrap_or(false)
    && let Err(error) = autolaunch.enable()
  {
    log::warn!("Couldn't refresh Start with Windows: {error}");
  }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  let mut context = tauri::generate_context!();
  // tauri.conf.json preloads notes.db; point it at this build's database.
  context
    .config_mut()
    .plugins
    .0
    .insert("sql".into(), serde_json::json!({ "preload": [DATABASE] }));
  tauri::Builder::default()
    // First, so a second launch stops before anything else starts. The
    // running copy opens its main window instead.
    .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
      app_windows::open_main(app, None);
    }))
    .plugin(tauri_plugin_opener::init())
    // settings.json, shared by Rust and every window (src/lib/settings.ts).
    .plugin(tauri_plugin_store::Builder::new().build())
    // Start with Windows: Settings adds or removes the app in Windows' startup list.
    .plugin(autostart())
    // Folder and file pickers for export and backup. Only Rust calls it.
    .plugin(tauri_plugin_dialog::init())
    .plugin(
      tauri_plugin_sql::Builder::new()
        .add_migrations(DATABASE, migrations())
        .build(),
    )
    .plugin(
      tauri_plugin_global_shortcut::Builder::new()
        // The new-note hotkey is the only one registered (src/hotkey.rs), so
        // any press makes a note, whichever keys you chose in Settings.
        .with_handler(|app, _shortcut, event| {
          if event.state() == ShortcutState::Pressed {
            notes::new_note(app);
          }
        })
        .build(),
    )
    .plugin(tauri_plugin_updater::Builder::new().build())
    // The Rust functions JS can call with invoke().
    .invoke_handler(tauri::generate_handler![
      notes::open_note,
      notes::create_note,
      notes::close_note,
      notes::exit_saved,
      notes::set_note_layer,
      notes::set_note_raised,
      notes::bring_back,
      settings::set_theme,
      hotkey::hotkey_status,
      hotkey::set_hotkey,
      hotkey::pause_hotkey,
      hotkey::resume_hotkey,
      app_windows::take_view,
      app_windows::show_welcome,
      app_windows::open_dashboard,
      chores::finish_chore,
      files::export_markdown,
      files::save_backup,
      files::open_backup,
      daily::daily_status,
      daily::choose_daily_folder,
      daily::stop_daily_backups,
      daily::save_daily_backup,
      updates::update_status,
      updates::check_for_updates,
      updates::install_update,
      logs::report_error,
      logs::open_log_folder,
      wake::schedule_wake
    ])
    .setup(move |app| {
      logs::start(app.handle())?;
      app.manage(app_windows::PendingView::default());
      app.manage(chores::Chores::default());
      show_desktop::manage(app.handle());
      app.manage(notes::ExitSaves::default());
      app.manage(notes::Opening::default());
      hotkey::register_saved(app.handle());
      refresh_autostart(app.handle());
      // Before any window opens, so none flashes the other theme.
      settings::apply_saved_theme(app.handle());
      tray::create(app.handle())?;
      // "Hide until…" times, handed over by the restore chore below (R-09).
      wake::watch(app.handle());
      // Reopen every visible note, and any that came due while the app was closed.
      chores::run(app.handle(), "restore");
      // The first launch: say hello, with a sample note.
      if !settings::welcomed(app.handle()) {
        app_windows::open_welcome(app.handle());
      }
      // Another app holds the new-note keys: say so, in Settings.
      hotkey::warn_if_taken(app.handle());
      // Keep notes.db itself current (src/database.rs).
      database::watch(app.handle());
      // A backup each day, if you picked a folder for them (R-04).
      daily::watch(app.handle());
      monitors::watch(app.handle().clone());
      // Desktop notes stay visible through Win+D.
      #[cfg(windows)]
      show_desktop::watch(app.handle().clone());
      updates::watch(app.handle());
      Ok(())
    })
    .build(context)
    .unwrap_or_else(|error| logs::fail_to_start(&error))
    .run(|_app, event| {
      // Closing the last window asks to exit with no code. Stay running in the
      // tray; only Quit (app.exit(0), which has a code) ends the app.
      if let RunEvent::ExitRequested {
        code: None, api, ..
      } = event
      {
        api.prevent_exit();
      }
    });
}

#[cfg(test)]
mod tests {
  use super::migrations;

  // A migration file that isn't in migrations() would pass every other test
  // (they apply the whole folder) and never run in the app. Keep the two in
  // step: same files, same order, same SQL.
  #[test]
  fn every_migration_file_is_listed() {
    let folder = concat!(env!("CARGO_MANIFEST_DIR"), "/migrations");
    let mut files: Vec<_> = std::fs::read_dir(folder)
      .unwrap()
      .map(|entry| entry.unwrap().path())
      .filter(|path| path.extension().is_some_and(|ext| ext == "sql"))
      .collect();
    files.sort();

    let listed = migrations();
    assert_eq!(
      files.len(),
      listed.len(),
      "migrations() and {folder} differ"
    );
    for (n, (path, migration)) in files.iter().zip(&listed).enumerate() {
      let name = path.file_name().unwrap().to_string_lossy();
      assert_eq!(migration.version, n as i64 + 1, "{name} is out of order");
      assert!(
        name.starts_with(&format!("{:04}_", migration.version)),
        "{name} doesn't match version {}",
        migration.version
      );
      assert_eq!(
        migration.sql,
        std::fs::read_to_string(path).unwrap(),
        "{name} isn't the SQL migrations() includes"
      );
    }
  }
}
