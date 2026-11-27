// Windows-only extras that Tauri doesn't wrap. Each reaches the raw window
// handle through Tauri and calls Win32 directly.

use tauri::WebviewWindow;
use windows::Win32::UI::WindowsAndMessaging::{
  GWL_EXSTYLE, GetWindowLongPtrW, SWP_FRAMECHANGED, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE,
  SWP_NOZORDER, SetWindowLongPtrW, SetWindowPos, WS_EX_APPWINDOW, WS_EX_TOOLWINDOW,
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

/// Asks WebView2 to keep this window's memory low (true) or normal (false).
/// Tauri doesn't wrap this setting, so we reach the raw WebView2 object.
pub fn set_low_memory(window: &WebviewWindow, low: bool) {
  use webview2_com::Microsoft::Web::WebView2::Win32::{
    COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW, COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL,
    ICoreWebView2_19,
  };
  use windows::core::Interface;

  let level = if low {
    COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW
  } else {
    COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL
  };
  let _ = window.with_webview(move |webview| unsafe {
    // Version 19 of the WebView2 interface added the setting; an older
    // runtime fails the cast and the note just stays at normal.
    let result = webview
      .controller()
      .CoreWebView2()
      .and_then(|core| core.cast::<ICoreWebView2_19>())
      .and_then(|core| core.SetMemoryUsageTargetLevel(level));
    if let Err(error) = result {
      log::warn!("couldn't set the WebView2 memory level: {error}");
    }
  });
}
