//! Snapping (R-11): where a dragged note's paper lines up with the other
//! notes and the screen's edge. Physical pixels; the window code turns
//! window rects into papers before asking.

// Snapping is Windows only, so on macOS nothing calls it.
#![cfg_attr(not(windows), allow(dead_code))]

/// The gap between two papers, and between a paper and the screen's edge;
/// how near an edge has to be to snap; a note window's transparent margin.
/// Logical pixels.
pub const GAP: f64 = 8.0;
pub const REACH: f64 = 10.0;
pub const MARGIN: f64 = 8.0;

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Edges {
  pub left: i32,
  pub top: i32,
  pub right: i32,
  pub bottom: i32,
}

/// The smallest of `moves` within `reach`, or 0.
fn nearest(moves: impl Iterator<Item = i32>, reach: i32) -> i32 {
  moves
    .filter(|by| by.abs() <= reach)
    .min_by_key(|by| by.abs())
    .unwrap_or(0)
}

/// How far to move `moving` so it snaps: beside another paper (`gap` apart),
/// lined up with one, or `gap` in from the screen's edge. Each axis on its
/// own, and only papers near on the other axis count.
pub fn nudge(moving: Edges, others: &[Edges], area: Edges, gap: i32, reach: i32) -> (i32, i32) {
  let near = gap + reach;
  let level = others
    .iter()
    .filter(|o| moving.top < o.bottom + near && moving.bottom > o.top - near);
  let stacked = others
    .iter()
    .filter(|o| moving.left < o.right + near && moving.right > o.left - near);

  let dx = nearest(
    level
      .flat_map(|o| {
        [
          o.right + gap - moving.left,
          o.left - gap - moving.right,
          o.left - moving.left,
          o.right - moving.right,
        ]
      })
      .chain([
        area.left + gap - moving.left,
        area.right - gap - moving.right,
      ]),
    reach,
  );
  let dy = nearest(
    stacked
      .flat_map(|o| {
        [
          o.bottom + gap - moving.top,
          o.top - gap - moving.bottom,
          o.top - moving.top,
          o.bottom - moving.bottom,
        ]
      })
      .chain([
        area.top + gap - moving.top,
        area.bottom - gap - moving.bottom,
      ]),
    reach,
  );
  (dx, dy)
}

/// Windows moves a dragged note itself, in its own loop, so the page never
/// sees the drag. Each note window is subclassed: when Windows says where
/// it's about to move the note (`WM_MOVING`), the rect is nudged so the
/// paper snaps. Alt held moves it freely.
#[cfg(windows)]
mod window {
  use super::{Edges, GAP, MARGIN, REACH, nudge};
  use std::sync::Mutex;
  use tauri::WebviewWindow;
  use windows::Win32::Foundation::{HWND, LPARAM, LRESULT, RECT, WPARAM};
  use windows::Win32::Graphics::Gdi::{
    GetMonitorInfoW, MONITOR_DEFAULTTONEAREST, MONITORINFO, MonitorFromRect,
  };
  use windows::Win32::UI::HiDpi::GetDpiForWindow;
  use windows::Win32::UI::Input::KeyboardAndMouse::{GetKeyState, VK_MENU};
  use windows::Win32::UI::Shell::{DefSubclassProc, RemoveWindowSubclass, SetWindowSubclass};
  use windows::Win32::UI::WindowsAndMessaging::{
    GetWindowRect, IsWindowVisible, WM_MOVING, WM_NCDESTROY,
  };

  /// Our subclass's id among the window's subclasses (tao has its own).
  const ID: usize = 0x5354_4b59;

  /// Every note window's handle, as isize (HWND isn't Send). Kept here so
  /// the handler never asks Tauri for its windows during Windows' move loop.
  static NOTES: Mutex<Vec<isize>> = Mutex::new(Vec::new());

  fn scale(hwnd: HWND) -> f64 {
    f64::from(unsafe { GetDpiForWindow(hwnd) }) / 96.0
  }

  fn px(logical: f64, scale: f64) -> i32 {
    (logical * scale).round() as i32
  }

  /// A window rect's paper: in by the margin on every side.
  fn paper(rect: &RECT, scale: f64) -> Edges {
    let m = px(MARGIN, scale);
    Edges {
      left: rect.left + m,
      top: rect.top + m,
      right: rect.right - m,
      bottom: rect.bottom - m,
    }
  }

  /// The other shown notes' papers.
  fn others(moving: HWND) -> Vec<Edges> {
    let handles = NOTES.lock().map(|notes| notes.clone()).unwrap_or_default();
    handles
      .into_iter()
      .map(|handle| HWND(handle as *mut _))
      .filter(|&hwnd| hwnd != moving && unsafe { IsWindowVisible(hwnd) }.as_bool())
      .filter_map(|hwnd| {
        let mut rect = RECT::default();
        unsafe { GetWindowRect(hwnd, &mut rect) }.ok()?;
        Some(paper(&rect, scale(hwnd)))
      })
      .collect()
  }

  /// The work area (no taskbar) of the monitor under `rect`.
  fn work_area(rect: &RECT) -> Option<Edges> {
    let mut info = MONITORINFO {
      cbSize: size_of::<MONITORINFO>() as u32,
      ..Default::default()
    };
    let found = unsafe {
      let monitor = MonitorFromRect(rect, MONITOR_DEFAULTTONEAREST);
      GetMonitorInfoW(monitor, &mut info)
    };
    found.as_bool().then(|| {
      let work = info.rcWork;
      Edges {
        left: work.left,
        top: work.top,
        right: work.right,
        bottom: work.bottom,
      }
    })
  }

  unsafe extern "system" fn on_message(
    hwnd: HWND,
    message: u32,
    wparam: WPARAM,
    lparam: LPARAM,
    _id: usize,
    _data: usize,
  ) -> LRESULT {
    match message {
      // Windows is about to move the note to *lparam. Alt held: let it.
      WM_MOVING if unsafe { GetKeyState(i32::from(VK_MENU.0)) } >= 0 => {
        // wry's own handler first: it tells WebView2 the window is moving.
        unsafe { DefSubclassProc(hwnd, message, wparam, lparam) };
        // SAFETY: for WM_MOVING, lparam points at the window's new RECT.
        let rect = unsafe { &mut *(lparam.0 as *mut RECT) };
        let s = scale(hwnd);
        if let Some(area) = work_area(rect) {
          let (dx, dy) = nudge(
            paper(rect, s),
            &others(hwnd),
            area,
            px(GAP, s),
            px(REACH, s),
          );
          rect.left += dx;
          rect.right += dx;
          rect.top += dy;
          rect.bottom += dy;
        }
        LRESULT(1)
      }
      WM_NCDESTROY => {
        if let Ok(mut notes) = NOTES.lock() {
          notes.retain(|&handle| handle != hwnd.0 as isize);
        }
        unsafe {
          let _ = RemoveWindowSubclass(hwnd, Some(on_message), ID);
          DefSubclassProc(hwnd, message, wparam, lparam)
        }
      }
      _ => unsafe { DefSubclassProc(hwnd, message, wparam, lparam) },
    }
  }

  /// Snaps this note while it's dragged. Windows lets only the thread that
  /// owns a window subclass it, and notes are built off the main thread that
  /// owns them, so this hops over (A-01).
  pub fn attach(window: &WebviewWindow) {
    let note = window.clone();
    let sent = window.run_on_main_thread(move || {
      // Gone already.
      let Ok(hwnd) = note.hwnd() else { return };
      if !unsafe { SetWindowSubclass(hwnd, Some(on_message), ID, 0) }.as_bool() {
        log::warn!("Couldn't attach snapping to {}", note.label());
        return;
      }
      // Only once it's attached: WM_NCDESTROY is what takes it out again.
      if let Ok(mut notes) = NOTES.lock() {
        notes.push(hwnd.0 as isize);
      }
    });
    if let Err(error) = sent {
      log::warn!("Couldn't attach snapping to {}: {error}", window.label());
    }
  }
}

#[cfg(windows)]
pub use window::attach;

#[cfg(test)]
mod tests {
  use super::*;

  const AREA: Edges = Edges {
    left: 0,
    top: 0,
    right: 1920,
    bottom: 1040,
  };
  const OTHER: Edges = Edges {
    left: 1000,
    top: 100,
    right: 1260,
    bottom: 360,
  };

  /// A 260px paper with its top left corner at (x, y).
  fn paper(x: i32, y: i32) -> Edges {
    Edges {
      left: x,
      top: y,
      right: x + 260,
      bottom: y + 260,
    }
  }

  fn snap(moving: Edges, others: &[Edges]) -> (i32, i32) {
    nudge(moving, others, AREA, 8, 10)
  }

  #[test]
  fn sits_beside_another_note_8px_apart() {
    // Right of it, left of it, below it, above it: each 5px short.
    assert_eq!(snap(paper(1263, 100), &[OTHER]), (5, 0));
    assert_eq!(snap(paper(737, 100), &[OTHER]), (-5, 0));
    assert_eq!(snap(paper(1000, 363), &[OTHER]), (0, 5));
    assert_eq!(snap(paper(1000, -163), &[OTHER]), (0, -5));
  }

  #[test]
  fn lines_up_with_another_note() {
    // Beside it, 6px low: the gap and the tops at once.
    assert_eq!(snap(paper(1265, 106), &[OTHER]), (3, -6));
    // Under it, 4px right: lefts together, and the gap.
    assert_eq!(snap(paper(1004, 372), &[OTHER]), (-4, -4));
  }

  #[test]
  fn sits_8px_in_from_the_screens_edge() {
    assert_eq!(snap(paper(1647, 500), &[]), (5, 0));
    assert_eq!(snap(paper(3, 500), &[]), (5, 0));
    assert_eq!(snap(paper(500, 775), &[]), (0, -3));
  }

  #[test]
  fn lets_go_past_10px() {
    assert_eq!(snap(paper(1279, 500), &[OTHER]), (0, 0));
    assert_eq!(snap(paper(1271, 111), &[OTHER]), (-3, 0));
  }

  #[test]
  fn a_note_far_away_on_the_other_axis_doesnt_count() {
    // 300px below it: lefts stay apart.
    let below = paper(1004, 660);
    assert_eq!(snap(below, &[OTHER]), (0, 0));
  }

  #[test]
  fn the_nearer_edge_wins() {
    let near = Edges {
      left: 1270,
      top: 100,
      right: 1530,
      bottom: 360,
    };
    // Left edge 1275: 7px from the gap beside OTHER, 5px from near's left.
    assert_eq!(snap(paper(1275, 100), &[OTHER, near]), (-5, 0));
  }
}
