use tauri::RunEvent;
use tauri_plugin_sql::{Migration, MigrationKind};

mod app_windows;
mod notes;
mod tray;
#[cfg(windows)]
mod win32;

// Schema versions, applied in order. The plugin records which versions a
// database has had, so each runs once. include_str! copies the SQL file into
// the app at compile time.
fn migrations() -> Vec<Migration> {
  vec![Migration {
    version: 1,
    description: "create notes",
    sql: include_str!("../migrations/0001_create_notes.sql"),
    kind: MigrationKind::Up,
  }]
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .plugin(tauri_plugin_opener::init())
    .plugin(
      tauri_plugin_sql::Builder::new()
        .add_migrations("sqlite:notes.db", migrations())
        .build(),
    )
    // The Rust functions JS can call with invoke().
    .invoke_handler(tauri::generate_handler![
      notes::open_note,
      notes::close_note,
      notes::set_note_layer
    ])
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      tray::create(app.handle())?;
      // Reopen every visible note.
      app_windows::run_chore(app.handle(), "restore");
      Ok(())
    })
    .build(tauri::generate_context!())
    .expect("error while building tauri application")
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
