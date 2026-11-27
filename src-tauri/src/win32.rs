// Windows-only extras that Tauri doesn't wrap. Each reaches the raw window
// handle through Tauri and calls Win32 directly.

use tauri::WebviewWindow;
use windows::Win32::UI::WindowsAndMessaging::{
  GetWindowLongPtrW, SetWindowLongPtrW, SetWindowPos, GWL_EXSTYLE, SWP_FRAMECHANGED,
  SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE, SWP_NOZORDER, WS_EX_APPWINDOW, WS_EX_TOOLWINDOW,
};

/// Keeps the window out of Alt+Tab (and the taskbar). Tauri's skip_taskbar
/// only removes the taskbar button; Alt+Tab needs the "tool window" style.
pub fn hide_from_alt_tab(window: &WebviewWindow) -> Result<(), Box<dyn std::error::Error>> {
  let hwnd = window.hwnd()?;
  unsafe {
    let style = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
    let style = (style | WS_EX_TOOLWINDOW.0 as isize) & !(WS_EX_APPWINDOW.0 as isize);
    SetWindowLongPtrW(hwnd, GWL_EXSTYLE, style);
    // Windows caches styles; FRAMECHANGED makes it re-read them.
    SetWindowPos(
      hwnd,
      None,
      0,
      0,
      0,
      0,
      SWP_FRAMECHANGED | SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE,
    )?;
  }
  Ok(())
}
