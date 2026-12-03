//! A desktop note whose "Hide until…" came stays in front until you click
//! anywhere else (R-09). Windows has no such event, so this watches the window
//! in front, and has to tell you clicking from everything else that changes
//! it: locking and unlocking, other notes opening, an app's popup (A-03).

use std::sync::{Mutex, MutexGuard, PoisonError};
use std::time::Duration;
use tauri::{Manager, WebviewWindow};
use windows::Win32::System::RemoteDesktop::{
  WTS_CURRENT_SESSION, WTS_SESSIONSTATE_LOCK, WTSFreeMemory, WTSINFOEXW,
  WTSQuerySessionInformationW, WTSSessionInfoEx,
};
use windows::Win32::System::SystemInformation::GetTickCount;
use windows::Win32::UI::Input::KeyboardAndMouse::{GetLastInputInfo, LASTINPUTINFO};
use windows::core::PWSTR;

const EVERY: Duration = Duration::from_millis(250);

/// Looks (2 s) that only note what's in front: after the note comes back, and
/// after you unlock, while Windows puts your windows back.
const SETTLE: u32 = 8;

/// A window that comes to the front this soon after a click or a key was
/// probably you.
const YOURS_MS: u32 = 1_000;

struct Watch {
  before: isize,
  settling: u32,
}

#[derive(Debug, PartialEq)]
enum Next {
  Wait,
  /// You clicked elsewhere.
  Sink,
  /// You clicked the note: the page takes it from here.
  InUse,
}

impl Watch {
  fn look(&mut self, note: isize, front: isize, locked: bool, touched: bool) -> Next {
    if locked {
      self.settling = SETTLE;
      return Next::Wait;
    }
    // Nothing in front: between two windows, or an administrator prompt.
    if front == 0 || front == self.before && self.settling == 0 {
      return Next::Wait;
    }
    self.before = front;
    if self.settling > 0 {
      self.settling -= 1;
      return Next::Wait;
    }
    match touched {
      false => Next::Wait,
      true if front == note => Next::InUse,
      true => Next::Sink,
    }
  }
}

/// The windows being watched. Their pages sink them on blur, which must wait:
/// locking the PC is a blur too.
static HELD: Mutex<Vec<isize>> = Mutex::new(Vec::new());

fn held() -> MutexGuard<'static, Vec<isize>> {
  HELD.lock().unwrap_or_else(PoisonError::into_inner)
}

fn id(window: &WebviewWindow) -> Option<isize> {
  window.hwnd().ok().map(|hwnd| hwnd.0 as isize)
}

/// True while the note stays in front whatever its page says.
pub fn is_held(window: &WebviewWindow) -> bool {
  id(window).is_some_and(|note| held().contains(&note))
}

/// Keeps the note where it is until you click, then sinks it.
pub fn hold(window: WebviewWindow) {
  let Some(note) = id(&window) else { return };
  held().push(note);
  std::thread::spawn(move || {
    let mut watch = Watch {
      before: 0,
      settling: SETTLE,
    };
    let next = loop {
      std::thread::sleep(EVERY);
      // Gone: hidden or trashed meanwhile.
      if id(&window) != Some(note) {
        break Next::InUse;
      }
      let front = crate::win32::front().0 as isize;
      match watch.look(note, front, locked(), touched()) {
        Next::Wait => {}
        next => break next,
      }
    };
    held().retain(|&other| other != note);
    // Not if you pinned it on top meanwhile, from the Dashboard (A-13).
    let on_desktop = window
      .state::<crate::show_desktop::ShowDesktop>()
      .is_on_desktop(window.label());
    if next == Next::Sink
      && on_desktop
      && let Err(error) = crate::notes::set_note_raised(window, false)
    {
      log::warn!("Couldn't put a woken note back on the desktop: {error}");
    }
  });
}

/// Whether you used the mouse or the keyboard just now.
fn touched() -> bool {
  let mut last = LASTINPUTINFO {
    cbSize: size_of::<LASTINPUTINFO>() as u32,
    dwTime: 0,
  };
  unsafe { GetLastInputInfo(&mut last) }.as_bool()
    // Both count milliseconds since Windows started, and wrap after 49 days.
    && unsafe { GetTickCount() }.wrapping_sub(last.dwTime) < YOURS_MS
}

/// Whether the PC is locked. False if Windows won't say.
fn locked() -> bool {
  let mut info = PWSTR::null();
  let mut size = 0;
  let asked = unsafe {
    WTSQuerySessionInformationW(
      None,
      WTS_CURRENT_SESSION,
      WTSSessionInfoEx,
      &mut info,
      &mut size,
    )
  };
  if asked.is_err() || info.is_null() {
    return false;
  }
  // SAFETY: WTSSessionInfoEx answers with a WTSINFOEXW, checked by its size,
  // whose only level is 1. It's ours to free.
  unsafe {
    let locked = size as usize >= size_of::<WTSINFOEXW>() && {
      let info = &*info.0.cast::<WTSINFOEXW>();
      info.Data.WTSInfoExLevel1.SessionFlags == WTS_SESSIONSTATE_LOCK as i32
    };
    WTSFreeMemory(info.0.cast());
    locked
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  const NOTE: isize = 1;
  const APP: isize = 2;
  const OTHER: isize = 3;

  /// Past the first seconds, with APP in front.
  fn settled() -> Watch {
    Watch {
      before: APP,
      settling: 0,
    }
  }

  #[test]
  fn sinks_when_you_click_elsewhere() {
    let mut watch = settled();
    assert_eq!(watch.look(NOTE, APP, false, true), Next::Wait);
    assert_eq!(watch.look(NOTE, OTHER, false, true), Next::Sink);
  }

  #[test]
  fn a_click_on_the_note_hands_it_to_the_page() {
    assert_eq!(settled().look(NOTE, NOTE, false, true), Next::InUse);
  }

  #[test]
  fn a_window_that_came_by_itself_doesnt_count() {
    let mut watch = settled();
    assert_eq!(watch.look(NOTE, OTHER, false, false), Next::Wait);
    // Nor does using that window afterwards. Your click on another does.
    assert_eq!(watch.look(NOTE, OTHER, false, true), Next::Wait);
    assert_eq!(watch.look(NOTE, APP, false, true), Next::Sink);
  }

  #[test]
  fn nothing_in_front_is_not_a_click() {
    let mut watch = settled();
    assert_eq!(watch.look(NOTE, 0, false, true), Next::Wait);
    assert_eq!(watch.look(NOTE, APP, false, true), Next::Wait);
  }

  #[test]
  fn unlocking_doesnt_sink_it() {
    let mut watch = settled();
    // The lock screen, then your password.
    assert_eq!(watch.look(NOTE, OTHER, true, true), Next::Wait);
    assert_eq!(watch.look(NOTE, 0, true, true), Next::Wait);
    // Unlocked: the lock screen goes, and your windows come back.
    assert_eq!(watch.look(NOTE, OTHER, false, true), Next::Wait);
    for _ in 1..SETTLE {
      assert_eq!(watch.look(NOTE, APP, false, true), Next::Wait);
    }
    assert_eq!(watch.look(NOTE, APP, false, true), Next::Wait);
    assert_eq!(watch.look(NOTE, OTHER, false, true), Next::Sink);
  }

  #[test]
  fn other_notes_opening_at_launch_dont_sink_it() {
    let mut watch = Watch {
      before: 0,
      settling: SETTLE,
    };
    assert_eq!(watch.look(NOTE, OTHER, false, true), Next::Wait);
    assert_eq!(watch.look(NOTE, NOTE, false, true), Next::Wait);
    assert_eq!(watch.look(NOTE, APP, false, true), Next::Wait);
  }
}
