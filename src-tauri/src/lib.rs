use tauri::RunEvent;
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};
use tauri_plugin_sql::{Migration, MigrationKind};

mod app_windows;
mod monitors;
mod notes;
mod settings;
mod tray;
mod updates;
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
  // Ctrl+Alt+N makes a new note, from anywhere. Changeable in Settings (chunk 8).
  let new_note_key = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::ALT), Code::KeyN);

  tauri::Builder::default()
    // First, so a second launch stops before anything else starts. The
    // running copy opens its main window instead.
    .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
      app_windows::open_main(app);
    }))
    .plugin(tauri_plugin_opener::init())
    // settings.json, shared by Rust and every window (src/lib/settings.ts).
    .plugin(tauri_plugin_store::Builder::new().build())
    .plugin(
      tauri_plugin_sql::Builder::new()
        .add_migrations("sqlite:notes.db", migrations())
        .build(),
    )
    .plugin(
      tauri_plugin_global_shortcut::Builder::new()
        .with_handler(move |app, shortcut, event| {
          if shortcut == &new_note_key && event.state() == ShortcutState::Pressed {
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
      notes::set_note_layer,
      notes::set_note_raised,
      settings::set_theme
    ])
    .setup(move |app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      // If another app owns the key, carry on without it: the tray's New note
      // still works, and Settings (chunk 8) will show the problem.
      if let Err(error) = app.global_shortcut().register(new_note_key) {
        log::warn!("Couldn't register Ctrl+Alt+N: {error}");
      }
      // Before any window opens, so none flashes the other theme.
      settings::apply_saved_theme(app.handle());
      tray::create(app.handle())?;
      // Reopen every visible note.
      app_windows::run_chore(app.handle(), "restore");
      monitors::watch(app.handle().clone());
      updates::watch(app.handle());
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
