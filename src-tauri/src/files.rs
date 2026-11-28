//! Writing your notes out to files you pick: Markdown export now, backups next.
//! The page never sends a path. Rust shows Windows' own picker and writes only
//! where you chose, so a page can't ask Rust to write just anywhere.

use std::fs::{self, OpenOptions};
use std::io::Write;
use std::path::{Path, PathBuf};

use serde::Deserialize;
use tauri::AppHandle;
use tauri_plugin_dialog::DialogExt;

#[derive(Deserialize)]
pub struct ExportFile {
  /// Without ".md". The page picks it (src/lib/backup.ts); Rust checks it again.
  name: String,
  content: String,
}

/// True for a plain file name Windows accepts: no folders, nothing forbidden.
fn safe_name(name: &str) -> bool {
  !name.is_empty()
    && name.chars().count() <= 80
    && !name.ends_with(['.', ' '])
    && !name
      .chars()
      .any(|c| c.is_control() || r#"<>:"/\|?*"#.contains(c))
}

/// "Stucky Notes export 2026-11-28 1432", or "… (2)" if that one exists.
fn new_folder(parent: &Path, stamp: &str) -> Result<PathBuf, String> {
  let base = format!("Stucky Notes export {stamp}");
  for n in 1..100 {
    let name = if n == 1 {
      base.clone()
    } else {
      format!("{base} ({n})")
    };
    let folder = parent.join(name);
    match fs::create_dir(&folder) {
      Ok(()) => return Ok(folder),
      Err(error) if error.kind() == std::io::ErrorKind::AlreadyExists => continue,
      Err(error) => return Err(error.to_string()),
    }
  }
  Err("Couldn't make a folder for the export".to_owned())
}

/// Asks for a folder, makes "Stucky Notes export <stamp>" inside it (so it
/// never overwrites your files), and writes one file per note. Returns the
/// new folder, or None if you cancelled.
///
/// An async command runs off the main thread, so waiting on the picker here
/// doesn't freeze the app.
#[tauri::command]
pub async fn export_markdown(
  app: AppHandle,
  files: Vec<ExportFile>,
  stamp: String,
) -> Result<Option<String>, String> {
  if !safe_name(&stamp) {
    return Err("Bad stamp".to_owned());
  }
  if let Some(file) = files.iter().find(|file| !safe_name(&file.name)) {
    return Err(format!("Bad file name: {}", file.name));
  }
  let Some(picked) = app.dialog().file().blocking_pick_folder() else {
    return Ok(None);
  };
  let parent = picked.into_path().map_err(|e| e.to_string())?;
  let folder = new_folder(&parent, &stamp)?;
  for file in &files {
    // create_new: never replace a file, even one that appeared meanwhile.
    let mut out = OpenOptions::new()
      .write(true)
      .create_new(true)
      .open(folder.join(format!("{}.md", file.name)))
      .map_err(|e| format!("{}: {e}", file.name))?;
    out
      .write_all(file.content.as_bytes())
      .map_err(|e| format!("{}: {e}", file.name))?;
  }
  Ok(Some(folder.to_string_lossy().into_owned()))
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn safe_names_are_plain_file_names() {
    assert!(safe_name("Groceries (2)"));
    assert!(safe_name("2026-11-28 1432"));
    for bad in ["", "..", "a/b", r"a\b", "C:", "a.", "a ", "a\u{7}b"] {
      assert!(!safe_name(bad), "{bad:?} should be refused");
    }
  }

  #[test]
  fn new_folder_never_reuses_one() {
    let parent = std::env::temp_dir().join(format!("stucky-test-{}", uuid::Uuid::new_v4()));
    fs::create_dir(&parent).unwrap();
    let first = new_folder(&parent, "stamp").unwrap();
    let second = new_folder(&parent, "stamp").unwrap();
    assert!(first.ends_with("Stucky Notes export stamp"));
    assert!(second.ends_with("Stucky Notes export stamp (2)"));
    fs::remove_dir_all(&parent).unwrap();
  }
}
