// Windows-only extras that Tauri doesn't wrap. Each reaches the raw window
// handle through Tauri and calls Win32 directly.

use tauri::{Manager, Theme, WebviewWindow};
use windows::Win32::Foundation::{COLORREF, HWND};
use windows::Win32::Graphics::Dwm::{DWMWA_CAPTION_COLOR, DWMWA_TEXT_COLOR, DwmSetWindowAttribute};
use windows::Win32::UI::WindowsAndMessaging::{
  GWL_EXSTYLE, GetForegroundWindow, GetWindowLongPtrW, SWP_FRAMECHANGED, SWP_NOACTIVATE,
  SWP_NOMOVE, SWP_NOSIZE, SWP_NOZORDER, SetForegroundWindow, SetWindowLongPtrW, SetWindowPos,
  WS_EX_APPWINDOW, WS_EX_TOOLWINDOW,
};

/// The window in front right now.
pub fn front() -> HWND {
  unsafe { GetForegroundWindow() }
}

/// Showing a hidden window brings it to the front, and Tauri can't show one
/// without that (tao drops its "don't focus" flag once the window exists, and
/// WS_EX_NOACTIVATE doesn't stop ShowWindow). So after a note was shown only
/// to be seen, this hands the front back to `before`, the window that had it.
/// Only when `before` is one of ours, like the Dashboard: another app's
/// window might be on its way out, like the Start menu at launch. And another
/// app's window rarely loses the front this way anyway, since Windows lets
/// only the app in front take it.
pub fn give_front_back(window: &WebviewWindow, before: HWND) {
  let Ok(shown) = window.hwnd() else {
    return;
  };
  if before == shown || front() != shown {
    return;
  }
  let ours = window
    .webview_windows()
    .values()
    .any(|other| other.hwnd().is_ok_and(|hwnd| hwnd == before));
  if ours {
    let _ = unsafe { SetForegroundWindow(before) };
  }
}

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

/// Win32 colours are 0x00BBGGRR.
const fn rgb(r: u8, g: u8, b: u8) -> COLORREF {
  COLORREF(r as u32 | (g as u32) << 8 | (b as u32) << 16)
}

/// Paints the native title bar in DESIGN.md's canvas colour, with ink for the
/// title, so the bar blends into the window. DWM (the Desktop Window Manager,
/// which draws window frames) takes these colours on Windows 11; older
/// Windows fails the call and keeps its own bar.
pub fn tint_title_bar(
  window: &WebviewWindow,
  theme: Theme,
) -> Result<(), Box<dyn std::error::Error>> {
  // {colors.canvas} and {colors.ink} from src/lib/styles/tokens.css.
  let (caption, text) = match theme {
    Theme::Dark => (rgb(0x0c, 0x0c, 0x0e), rgb(0xf1, 0xf1, 0xf2)),
    _ => (rgb(0xf3, 0xf3, 0xf5), rgb(0x11, 0x11, 0x13)),
  };
  let hwnd = window.hwnd()?;
  let size = std::mem::size_of::<COLORREF>() as u32;
  unsafe {
    DwmSetWindowAttribute(hwnd, DWMWA_CAPTION_COLOR, (&raw const caption).cast(), size)?;
    DwmSetWindowAttribute(hwnd, DWMWA_TEXT_COLOR, (&raw const text).cast(), size)?;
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

/// What Ctrl+Alt+key would type on one of your keyboard layouts, if anything.
/// On layouts with AltGr, Windows reads Ctrl+Alt as AltGr: Ctrl+Alt+N is ñ on
/// US-International and ń on Polish, and a hotkey on those keys takes the
/// letter away from every app. None for hotkeys without both Ctrl and Alt.
pub fn altgr_text(accelerator: &str) -> Option<String> {
  use windows::Win32::UI::Input::KeyboardAndMouse::{
    GetKeyboardLayoutList, HKL, MAPVK_VSC_TO_VK_EX, MapVirtualKeyExW, ToUnicodeEx, VK_CONTROL,
    VK_LCONTROL, VK_LSHIFT, VK_MENU, VK_RMENU, VK_SHIFT,
  };

  let (key, modifiers) = accelerator.rsplit_once('+')?;
  let modifiers: Vec<&str> = modifiers.split('+').collect();
  if !(modifiers.contains(&"Ctrl") && modifiers.contains(&"Alt")) {
    return None;
  }
  let scan = scan_code(key)?;

  // AltGr down (Windows sends it as left Ctrl plus right Alt), and Shift if
  // the hotkey has it.
  let mut state = [0u8; 256];
  let mut held = vec![VK_CONTROL, VK_LCONTROL, VK_MENU, VK_RMENU];
  if modifiers.contains(&"Shift") {
    held.extend([VK_SHIFT, VK_LSHIFT]);
  }
  for vk in held {
    state[vk.0 as usize] = 0x80;
  }

  let count = unsafe { GetKeyboardLayoutList(None) };
  let mut layouts = vec![HKL::default(); usize::try_from(count).ok()?];
  unsafe { GetKeyboardLayoutList(Some(&mut layouts)) };
  layouts.into_iter().find_map(|layout| {
    let vk = unsafe { MapVirtualKeyExW(scan, MAPVK_VSC_TO_VK_EX, Some(layout)) };
    if vk == 0 {
      return None;
    }
    let mut text = [0u16; 8];
    // Flag 4 leaves the keyboard's dead-key state as it was.
    let typed = unsafe { ToUnicodeEx(vk, scan, &state, &mut text, 4, Some(layout)) };
    // Below zero: a dead key, such as an accent waiting for its letter.
    let length = if typed < 0 { 1 } else { typed as usize };
    let text = String::from_utf16_lossy(&text[..length.min(text.len())]);
    text.chars().any(|c| !c.is_control()).then_some(text)
  })
}

/// The key's scan code: where it sits on the keyboard, whatever the layout.
/// KeyboardEvent.code names those places too (KeyQ is the key right of Tab).
fn scan_code(code: &str) -> Option<u32> {
  // A to Z, from KeyA to KeyZ.
  const LETTERS: [u8; 26] = [
    0x1e, 0x30, 0x2e, 0x20, 0x12, 0x21, 0x22, 0x23, 0x17, 0x24, 0x25, 0x26, 0x32, 0x31, 0x18, 0x19,
    0x10, 0x13, 0x1f, 0x14, 0x16, 0x2f, 0x11, 0x2d, 0x15, 0x2c,
  ];
  if let Some(letter) = code.strip_prefix("Key") {
    let [letter] = letter.as_bytes() else {
      return None;
    };
    let index = letter.checked_sub(b'A')?;
    return LETTERS.get(usize::from(index)).copied().map(u32::from);
  }
  if let Some(digit) = code.strip_prefix("Digit") {
    let digit: u32 = digit.parse().ok().filter(|d: &u32| *d <= 9)?;
    // 1 to 9 are 0x02 to 0x0A, and 0 comes after them.
    return Some(if digit == 0 { 0x0b } else { digit + 1 });
  }
  Some(match code {
    "Minus" => 0x0c,
    "Equal" => 0x0d,
    "BracketLeft" => 0x1a,
    "BracketRight" => 0x1b,
    "Semicolon" => 0x27,
    "Quote" => 0x28,
    "Backquote" => 0x29,
    "Backslash" => 0x2b,
    "Comma" => 0x33,
    "Period" => 0x34,
    "Slash" => 0x35,
    "Space" => 0x39,
    _ => return None,
  })
}

#[cfg(test)]
mod tests {
  use super::{altgr_text, scan_code};

  #[test]
  fn keys_map_to_their_place_on_the_keyboard() {
    assert_eq!(scan_code("KeyA"), Some(0x1e));
    assert_eq!(scan_code("KeyN"), Some(0x31));
    assert_eq!(scan_code("KeyQ"), Some(0x10));
    assert_eq!(scan_code("KeyZ"), Some(0x2c));
    assert_eq!(scan_code("Digit1"), Some(0x02));
    assert_eq!(scan_code("Digit0"), Some(0x0b));
    assert_eq!(scan_code("Backquote"), Some(0x29));
    assert_eq!(scan_code("F5"), None);
    assert_eq!(scan_code("KeyAB"), None);
    assert_eq!(scan_code("Digit10"), None);
  }

  #[test]
  fn only_ctrl_and_alt_together_are_altgr() {
    assert_eq!(altgr_text("Alt+Shift+KeyN"), None);
    assert_eq!(altgr_text("Ctrl+Shift+KeyN"), None);
    assert_eq!(altgr_text("Ctrl+Alt+F5"), None);
  }
}
