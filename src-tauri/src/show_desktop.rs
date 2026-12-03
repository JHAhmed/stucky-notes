// Desktop notes stay visible through Show Desktop (Win+D), the way Rainmeter
// keeps its skins. See docs/research/show-desktop.md §2A.
//
// Show Desktop minimises every window that can be minimised (notes can't, see
// notes.rs), then raises the desktop above the other normal windows, which
// covers desktop notes. Windows doesn't announce it. So a hidden helper window
// is kept at the bottom of the stack: when the desktop comes out above the
// helper, it has been raised. Desktop notes then go on top until it drops
// back. The notes stay our own windows; nothing is moved into Explorer's.

mod detect;

use std::collections::HashSet;
use std::sync::Mutex;
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{AppHandle, Listener, Manager, WebviewWindow};

/// Which note windows sit on the desktop, whether Show Desktop has the
/// desktop raised right now, and whether the setting is on. set_note_layer
/// keeps the first up to date, the watcher sets the second, and Settings the
/// third.
pub struct ShowDesktop {
  layers: Mutex<Layers>,
  /// "Keep notes on screen with Win+D", kept here so the watcher doesn't read
  /// the settings store on every look (C-24).
  enabled: AtomicBool,
}

#[derive(Default)]
struct Layers {
  raised: bool,
  desktop_notes: HashSet<String>,
}

/// At launch: the state, starting from the saved setting (on unless turned
/// off), and following it from then on.
pub fn manage(app: &AppHandle) {
  let saved = crate::settings::get(app, "surviveShowDesktop")
    .and_then(|value| value.as_bool())
    .unwrap_or(true);
  app.manage(ShowDesktop::new(saved));
  // Settings emits this to every target after saving (saveSetting).
  let handle = app.clone();
  app.listen_any("settings:changed", move |event| {
    let Some(on) = detect::survive_setting(event.payload()) else {
      return;
    };
    if handle.state::<ShowDesktop>().set_enabled(on) {
      log::info!("Show Desktop: {}", if on { "watching" } else { "off" });
    }
  });
}

impl ShowDesktop {
  pub fn new(enabled: bool) -> Self {
    Self {
      layers: Mutex::default(),
      enabled: AtomicBool::new(enabled),
    }
  }

  /// Returns true when that changed it.
  pub fn set_enabled(&self, on: bool) -> bool {
    self.enabled.swap(on, Ordering::Relaxed) != on
  }

  #[cfg(windows)]
  pub fn is_enabled(&self) -> bool {
    self.enabled.load(Ordering::Relaxed)
  }

  /// Records a note's layer. Returns true when the desktop is raised, so a
  /// desktop note should go on top of it for now.
  pub fn record_layer(&self, label: &str, on_top: bool) -> bool {
    let Ok(mut layers) = self.layers.lock() else {
      return false;
    };
    if on_top {
      layers.desktop_notes.remove(label);
    } else {
      layers.desktop_notes.insert(label.to_owned());
    }
    layers.raised
  }

  /// A note window was destroyed: stop looking for it (N-11).
  pub fn forget(&self, label: &str) {
    if let Ok(mut layers) = self.layers.lock() {
      layers.desktop_notes.remove(label);
    }
  }

  pub fn is_raised(&self) -> bool {
    self
      .layers
      .lock()
      .map(|layers| layers.raised)
      .unwrap_or(false)
  }

  /// The desktop was raised or lowered: returns the desktop notes to move.
  #[cfg(windows)]
  fn set_raised(&self, raised: bool) -> Vec<String> {
    let Ok(mut layers) = self.layers.lock() else {
      return Vec::new();
    };
    layers.raised = raised;
    layers.desktop_notes.iter().cloned().collect()
  }

  #[cfg(windows)]
  pub fn is_on_desktop(&self, label: &str) -> bool {
    self
      .layers
      .lock()
      .is_ok_and(|layers| layers.desktop_notes.contains(label))
  }

  /// The notes that sit on the desktop.
  #[cfg(windows)]
  fn desktop_notes(&self) -> Vec<String> {
    self
      .layers
      .lock()
      .map(|layers| layers.desktop_notes.iter().cloned().collect())
      .unwrap_or_default()
  }
}

/// Puts a note on top of everything (above a raised desktop too), or under
/// everything. Tauri keeps the two flags apart, so the old one is cleared first.
/// Tauri also skips a flag it remembers as set, but Windows can move a window
/// behind its back: pressing Win+D again restores the old stacking order and
/// takes "on top" from the note it gives focus back to. So each flag is
/// cleared before it's set, which makes Tauri really apply it.
pub fn place(window: &WebviewWindow, on_top: bool) -> tauri::Result<()> {
  if on_top {
    window.set_always_on_bottom(false)?;
    window.set_always_on_top(false)?;
    window.set_always_on_top(true)
  } else {
    window.set_always_on_top(false)?;
    window.set_always_on_bottom(false)?;
    window.set_always_on_bottom(true)
  }
}

#[cfg(windows)]
pub use watcher::watch;

#[cfg(windows)]
mod watcher {
  use super::{ShowDesktop, detect, place};
  use std::sync::atomic::{AtomicBool, Ordering};
  use std::thread;
  use tauri::{AppHandle, Manager, WebviewWindow};
  use windows::Win32::Foundation::HWND;
  use windows::Win32::UI::Accessibility::{HWINEVENTHOOK, SetWinEventHook};
  use windows::Win32::UI::WindowsAndMessaging::{
    CreateWindowExW, DispatchMessageW, EVENT_SYSTEM_FOREGROUND, FindWindowExW, FindWindowW,
    GW_HWNDNEXT, GWL_EXSTYLE, GetWindow, GetWindowLongPtrW, HWND_BOTTOM, MSG,
    MsgWaitForMultipleObjects, PM_REMOVE, PeekMessageW, QS_ALLINPUT, SWP_NOACTIVATE, SWP_NOMOVE,
    SWP_NOSIZE, SetWindowPos, TranslateMessage, WINEVENT_OUTOFCONTEXT, WS_EX_NOACTIVATE,
    WS_EX_TOOLWINDOW, WS_EX_TOPMOST, WS_POPUP,
  };
  use windows::core::{PCWSTR, w};

  /// Set by the foreground hook: some window just came to the front, so look
  /// now instead of at the next tick.
  static FOREGROUND_CHANGED: AtomicBool = AtomicBool::new(false);

  unsafe extern "system" fn on_foreground(
    _hook: HWINEVENTHOOK,
    _event: u32,
    _window: HWND,
    _object: i32,
    _child: i32,
    _thread: u32,
    _time: u32,
  ) {
    FOREGROUND_CHANGED.store(true, Ordering::Relaxed);
  }

  /// The top-level window that holds the desktop icons (see detect::icon_host).
  fn icon_host() -> Option<HWND> {
    let progman = unsafe { FindWindowW(w!("Progman"), PCWSTR::null()) }.ok();
    let worker_after = |after: Option<HWND>| {
      unsafe { FindWindowExW(None, after, w!("WorkerW"), PCWSTR::null()) }.ok()
    };
    let workers = std::iter::successors(worker_after(None), |&worker| worker_after(Some(worker)));
    let holds_icons = |window: HWND| unsafe {
      FindWindowExW(Some(window), None, w!("SHELLDLL_DefView"), PCWSTR::null()).is_ok()
    };
    detect::icon_host(progman, workers, holds_icons)
  }

  /// True when `lower` is behind `upper` in the stack (see detect::is_behind).
  fn is_behind(lower: HWND, upper: HWND) -> bool {
    detect::is_behind(lower, upper, |window| {
      unsafe { GetWindow(window, GW_HWNDNEXT) }.ok()
    })
  }

  /// Whether Windows has the window on top right now, whatever Tauri remembers.
  fn is_on_top(window: &WebviewWindow) -> bool {
    window.hwnd().is_ok_and(|hwnd| {
      let style = unsafe { GetWindowLongPtrW(hwnd, GWL_EXSTYLE) };
      style & WS_EX_TOPMOST.0 as isize != 0
    })
  }

  /// Watches for Show Desktop on a thread of its own, for as long as the app runs.
  pub fn watch(app: AppHandle) {
    thread::spawn(move || {
      // The helper and the hook both belong to this thread, which waits on
      // its message queue below (that's how the hook's calls arrive).
      // "Static" is a built-in window class, so there's nothing to register.
      let helper = unsafe {
        CreateWindowExW(
          WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE,
          w!("Static"),
          PCWSTR::null(),
          WS_POPUP,
          0,
          0,
          0,
          0,
          None,
          None,
          None,
          None,
        )
      };
      let helper = match helper {
        Ok(helper) => helper,
        Err(error) => {
          log::warn!("Show Desktop: couldn't make the helper window: {error}");
          return;
        }
      };
      let hook = unsafe {
        SetWinEventHook(
          EVENT_SYSTEM_FOREGROUND,
          EVENT_SYSTEM_FOREGROUND,
          None,
          Some(on_foreground),
          0,
          0,
          WINEVENT_OUTOFCONTEXT,
        )
      };
      if hook.is_invalid() {
        log::warn!("Show Desktop: no foreground hook, checking on a timer only");
      }

      let mut state = detect::Tick::default();
      loop {
        // Settings can turn it off; then it does no Win32 work at all, and
        // the desktop never counts as raised.
        let enabled = app.state::<ShowDesktop>().is_enabled();
        unsafe {
          if enabled {
            let _ = SetWindowPos(
              helper,
              Some(HWND_BOTTOM),
              0,
              0,
              0,
              0,
              SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE,
            );
          }
          // Always, since that's how the hook's calls arrive.
          let mut msg = MSG::default();
          while PeekMessageW(&mut msg, None, 0, 0, PM_REMOVE).as_bool() {
            let _ = TranslateMessage(&msg);
            DispatchMessageW(&msg);
          }
        }
        let foreground_changed = FOREGROUND_CHANGED.swap(false, Ordering::Relaxed);

        let (next, action, wait) = detect::tick(state, enabled, foreground_changed, || {
          icon_host().is_some_and(|host| is_behind(helper, host))
        });
        state = next;
        match action {
          detect::Move::Nothing => {}
          detect::Move::Notes(raised) => {
            // Collect first, then move the windows without holding the lock.
            let notes = app.state::<ShowDesktop>().set_raised(raised);
            for label in notes {
              if let Some(window) = app.get_webview_window(&label)
                && let Err(error) = place(&window, raised)
              {
                log::warn!("Show Desktop: couldn't move {label}: {error}");
              }
            }
          }
          detect::Move::Relift => {
            for label in app.state::<ShowDesktop>().desktop_notes() {
              if let Some(window) = app.get_webview_window(&label)
                && !is_on_top(&window)
              {
                log::warn!("Show Desktop: {label} wasn't on top; lifting it again");
                if let Err(error) = place(&window, true) {
                  log::warn!("Show Desktop: couldn't move {label}: {error}");
                }
              }
            }
          }
        }
        // Sleeps until the timeout or a message (the hook) arrives.
        unsafe { MsgWaitForMultipleObjects(None, false, wait, QS_ALLINPUT) };
      }
    });
  }
}

#[cfg(all(test, windows))]
mod tests {
  use super::ShowDesktop;

  #[test]
  fn keeps_the_setting_and_says_when_it_changed() {
    let state = ShowDesktop::new(false);
    assert!(!state.is_enabled());
    assert!(state.set_enabled(true));
    assert!(!state.set_enabled(true));
    assert!(state.is_enabled());
  }

  #[test]
  fn desktop_notes_follow_their_layer() {
    let state = ShowDesktop::new(true);
    assert!(!state.record_layer("note-a", false));
    state.record_layer("note-b", false);
    state.record_layer("note-b", true);
    assert!(state.is_on_desktop("note-a"));
    assert!(!state.is_on_desktop("note-b"));
    assert_eq!(state.set_raised(true), vec!["note-a".to_owned()]);
    assert!(state.is_raised());
    // A note set to the desktop while it's raised hears that it should stay up.
    assert!(state.record_layer("note-c", false));
  }

  #[test]
  fn a_destroyed_note_is_forgotten() {
    let state = ShowDesktop::new(true);
    state.record_layer("note-a", false);
    state.record_layer("note-b", false);
    state.forget("note-a");
    assert_eq!(state.set_raised(true), vec!["note-b".to_owned()]);
  }
}
