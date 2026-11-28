# Rounded acrylic behind a frameless note window (Windows 11, Tauri 2)

Research for chunk 8, Task 1 (the frosted-blur spike). Researched 2026-11-28. Versions are the ones in `src-tauri/Cargo.lock`: `tauri` 2.12.7, `tauri-runtime-wry` 2.12.5, `tauri-utils` 2.10.4, `tao` 0.37.3, `wry` 0.57.4, `window-vibrancy` 0.8.1, `windows` 0.62.2. Crate paths below are relative to `~/.cargo/registry/src/index.crates.io-*/`. "Inference" means a conclusion from source or docs that nobody has run yet.

## Summary

- The square in the spike has two causes. First, the window is 8px bigger than the paper on every side (the transparent margin for the CSS shadow), and every Windows backdrop fills the whole window rectangle. Second, with `shadow(false)` the window has no non-client frame, so Windows 11 doesn't round it at all.
- Only DWM's own corner rounding clips the system backdrop cleanly, with antialiasing and a matching shadow. DWM rounds the window's rectangle, not the HTML. So **the window has to be exactly the paper**: no margin, no CSS shadow, and DWM's corners stand in for the CSS corners.
- DWM rounds a frameless window if it keeps frame styles (`WS_CAPTION` + `WS_THICKFRAME`) or a 1px frame. tao's undecorated windows already keep `WS_CAPTION | WS_SIZEBOX` and hide the frame in `WM_NCCALCSIZE`. Tauri's `shadow(true)` puts back the invisible frame, and with it the rounding and the DWM shadow.
- Microsoft's own PowerToys ships this exact recipe for an acrylic popup (merged 2026-09-09): `WS_CAPTION`, `WM_NCCALCSIZE` returning 0, `DWMSBT_TRANSIENTWINDOW`, `DWMWCP_ROUND`, no window region.
- **Product catch:** Microsoft says background acrylic turns to a solid colour "when an app window on desktop deactivates". Notes spend most of their time unfocused, and the planned opacity rule makes a note solid while it's focused. Taken together, the frost would only show when it's turned off. Check this first in the next spike. PowerToys works around it by sending `WM_NCACTIVATE(TRUE)`, but in Tauri that message also drives focus events, so it needs care (section 5).
- `SetWindowRgn` with a round-rect region does clip the blur. The edge is jagged, DWM stops rounding, the region needs redoing on every resize and DPI change, and PowerToys dropped it because the DWM shadow leaked past it. Keep it as a last resort only.
- CSS `backdrop-filter` can't blur the desktop. Its backdrop ends at the page's root element.

## 1. What the app and the spike do today

- `build_note_window` (`src-tauri/src/notes.rs:59-79`): `decorations(false)`, `transparent(true)`, `shadow(false)`, `no_redirection_bitmap(true)`, `skip_taskbar(true)`, `maximizable(false)`. The window is `NOTE_SIZE + 2 * MARGIN` with `MARGIN = 8.0` logical px (`notes.rs:5-10`). The comment says the margin holds the CSS shadow and Windows' resize strip.
- The note page wraps the paper in `<div class="group h-screen p-2">` with `<article class="... rounded-md ... shadow-note">` (`src/routes/note/[id]/+page.svelte:266-273`). `--radius-md` is 8px (`src/routes/layout.css:63`). So the paper is inset 8px, and its 8px corner radius matches the Windows 11 window radius ([Geometry in Windows 11](https://learn.microsoft.com/en-us/windows/apps/design/signature-experiences/geometry): "Top-level containers such as app windows ... 8px").
- `src-tauri/src/win32.rs` already calls `DwmSetWindowAttribute` (caption and text colour) and `SetWindowLongPtrW` + `SetWindowPos(SWP_FRAMECHANGED)` (for `WS_EX_TOOLWINDOW`). The `windows` features are `Win32_Foundation`, `Win32_Graphics_Dwm` and `Win32_UI_WindowsAndMessaging` (`src-tauri/Cargo.toml:42`).
- The spike (`spike/note-blur`, commit 4e86837) adds `.effects(EffectsBuilder::new().effect(Effect::Acrylic | Effect::Blur).build())` to the builder and changes the paper to 65% `color-mix`. The margin, `shadow(false)` and the CSS radius are unchanged.

## 2. What Tauri's effects call on Windows

- Tauri picks the first Windows effect from the list and calls `window_vibrancy::apply_blur` / `apply_acrylic` / `apply_mica` / `apply_tabbed` (`tauri-2.12.7/src/vibrancy/windows.rs:16-47`). Nothing else: no corner, region or frame call.
- `EffectsBuilder::radius` is "**macOS Only**" (`tauri-utils-2.10.4/src/config.rs:1887`). It does nothing here. A maintainer said there is "no way to set a custom radius" on Windows ([window-vibrancy#99](https://github.com/tauri-apps/window-vibrancy/issues/99)).
- `apply_acrylic` (`window-vibrancy-0.8.1/src/windows.rs:62-85`):
  - Build 22523 and later: `DwmSetWindowAttribute(DWMWA_SYSTEMBACKDROP_TYPE, DWMSBT_TRANSIENTWINDOW)`, with the build check at `windows.rs:289-291`. The tint colour is ignored on this path.
  - Build 17763 up to that: the undocumented `SetWindowCompositionAttribute` with `ACCENT_ENABLE_ACRYLICBLURBEHIND` (`windows.rs:219-256`).
- `apply_blur` (`windows.rs:16-37`) never uses the system backdrop. On Windows 10 1809+ and 11 it is always `SetWindowCompositionAttribute(ACCENT_ENABLE_BLURBEHIND)`. The crate warns it "has poor performance on Windows 11 build 22621", with lag when dragging (`window-vibrancy-0.8.1/src/lib.rs:40-50`). On Windows 7 only it is `DwmEnableBlurBehindWindow`.
- On this machine (build 26300), `Effect::Acrylic` is therefore the documented system backdrop, and `Effect::Blur` is the undocumented accent API.

Confidence: high (source).

## 3. The Win32 options, one by one

### `DWMWA_SYSTEMBACKDROP_TYPE` = `DWMSBT_TRANSIENTWINDOW` (acrylic)

- Microsoft: it draws "the backdrop material effect corresponding to a transient window **behind the entire window bounds**". On Windows 11 that is Desktop Acrylic. Minimum build 22621 ([DWM_SYSTEMBACKDROP_TYPE](https://learn.microsoft.com/en-us/windows/win32/api/dwmapi/ne-dwmapi-dwm_systembackdrop_type)). The attribute covers the window "including behind the non-client area" ([DWMWINDOWATTRIBUTE](https://learn.microsoft.com/en-us/windows/win32/api/dwmapi/ne-dwmapi-dwmwindowattribute)).
- So it can't follow HTML. It follows the window, and it is clipped only by whatever clips the window: DWM's corner rounding or a window region.
- DWM ignores it on a bare popup. PowerToys' comment: the backdrop is "silently ignored on plain WS_POPUP windows with no frame at all", so they add `WS_CAPTION` and return 0 from `WM_NCCALCSIZE` ([PowerToys `AltWindowCycle.cpp` at the merge commit, lines 173-185](https://github.com/microsoft/PowerToys/blob/6022efc25d5fae9880d48448f804581b0bd9a121/src/modules/AltWindowCycle/AltWindowCycle.cpp#L173-L185), [PR #50494](https://github.com/microsoft/PowerToys/pull/50494)). tao's windows already have `WS_CAPTION` (section 4), which is why the spike's acrylic showed up at all.
- Inactive windows: "only background acrylic will replace its translucency and texture with a solid color ... When an app window on desktop deactivates." The same happens with Transparency effects off, in Battery Saver, and on low-end hardware ([Acrylic material](https://learn.microsoft.com/en-us/windows/apps/design/style/acrylic)). PowerToys says the same thing about DWM, which "flattens Mica/acrylic backdrop material to a solid, non-blurred tint on any window it considers 'inactive'" ([`AltWindowCycle.cpp` 206-217](https://github.com/microsoft/PowerToys/blob/6022efc25d5fae9880d48448f804581b0bd9a121/src/modules/AltWindowCycle/AltWindowCycle.cpp#L206-L217)). The author of [window-vibrancy#142](https://github.com/tauri-apps/window-vibrancy/issues/142) saw acrylic go plain grey on focus loss (Windows 11 23H2).
- Light and dark: PowerToys sets `DWMWA_USE_IMMERSIVE_DARK_MODE` first because otherwise the backdrop "would tint itself light on a light-mode system" (same file, 188-199).

### `DWMWA_WINDOW_CORNER_PREFERENCE` (`DWMWCP_ROUND` / `DWMWCP_ROUNDSMALL`)

- DWM puts windows in three groups ([Apply rounded corners](https://learn.microsoft.com/en-us/windows/apps/desktop/modernize/ui/apply-rounded-corners)):
  1. Rounded by default: windows with a system frame, or windows that set "the WS_THICKFRAME and WS_CAPTION window styles or provid[e] a 1-pixel non-client area border".
  2. Not rounded by policy but able to opt in. The causes listed include "Empty non-client area". This is a tao window with `shadow(false)`. The API "is a hint to the system and does not guarantee rounding".
  3. Never rounded: "Per-pixel alpha layering" and "Window regions".
- Pop-ups can opt in: Microsoft's own example rounds a custom menu (a popup) with `DWMWCP_ROUNDSMALL` (same page, Example 4). Nothing rounds when the window is maximized, snapped, in a VM or in Azure Virtual Desktop.
- Does the rounding clip the backdrop? I found no Microsoft sentence that says so directly. The evidence is PowerToys, which relies "solely on DWMWA_WINDOW_CORNER_PREFERENCE = DWMWCP_ROUND" to shape its acrylic window. It dropped its manual region because "DWM's default elevation shadow is drawn to match whatever corner shape DWM is applying" ([`AltWindowCycle.cpp` 776-790](https://github.com/microsoft/PowerToys/blob/6022efc25d5fae9880d48448f804581b0bd9a121/src/modules/AltWindowCycle/AltWindowCycle.cpp#L776-L790)). Confidence: medium-high.
- Radius: 8px for windows by design. `ROUNDSMALL` is "a small radius", with no number given (4px is the in-page radius in the Geometry doc). Whether DWM scales the radius with DPI isn't documented. Check at 150%.
- Border: rounded Windows 11 windows get a 1px border. `DWMWA_BORDER_COLOR` = `DWMWA_COLOR_NONE` (0xFFFFFFFE) "will suppress the drawing of the window border. This makes it possible to have a rounded window with no border" (build 22000+, [DWMWINDOWATTRIBUTE](https://learn.microsoft.com/en-us/windows/win32/api/dwmapi/ne-dwmapi-dwmwindowattribute)). The border can also take the paper colour.

### The 1px DWM frame (`DwmExtendFrameIntoClientArea`, Tauri `shadow`)

- The old `window-shadows` crate, which maintainers pointed to for rounded corners on frameless Tauri windows, did exactly this: `DwmExtendFrameIntoClientArea` with 1px margins on all sides ([window-shadows `src/lib.rs`](https://github.com/tauri-apps/window-shadows/blob/dev/src/lib.rs)). Maintainer: "If you want rounded corners on Windows 11, you need to use `window-shadows` plugin and enable shadows" ([window-vibrancy#43](https://github.com/tauri-apps/window-vibrancy/issues/43)). In Tauri 2 this became the `shadow` option. A maintainer in 2025: "Shadows enable native borders, which produce the rounded corners" ([tauri#13859](https://github.com/tauri-apps/tauri/issues/13859)).
- PowerToys extends the frame with margins `{-1,-1,-1,-1}` before setting the backdrop (`AltWindowCycle.cpp` 201-204).
- The one report of acrylic + `window-shadows` (Tauri v1, 2024) said the shadow "seems to remove the acrylic effect" ([window-vibrancy#142](https://github.com/tauri-apps/window-vibrancy/issues/142)). That was before the system-backdrop path existed in window-vibrancy, and PowerToys now shows frame + backdrop working together. Treat it as stale but test it.

### `SetWindowCompositionAttribute` (`ACCENT_ENABLE_ACRYLICBLURBEHIND` / `ACCENT_ENABLE_BLURBEHIND`)

- Undocumented. window-vibrancy warns of lag when resizing or dragging (`lib.rs:40-50`, `85-95`). A 2026 commenter on [window-vibrancy#142](https://github.com/tauri-apps/window-vibrancy/issues/142) says it "covers the whole window rectangle" and can't be clipped to rounded corners on Windows 10. I found no primary source on whether DWM's Windows 11 rounding clips it. Avoid it; on Windows 11 the system backdrop replaces it.

### `DwmEnableBlurBehindWindow` with `hRgnBlur`

- "Beginning with Windows 8, calling this function doesn't result in the blur effect" ([DwmEnableBlurBehindWindow](https://learn.microsoft.com/en-us/windows/win32/api/dwmapi/nf-dwmapi-dwmenableblurbehindwindow)). Today it only turns on per-pixel alpha. tao uses it that way, with an empty region, to make transparent windows see-through. It skips the call when `no_redirection_bitmap` is set, as it is for notes (`tao-0.37.3/src/platform_impl/windows/window.rs:1218-1232`). A blur region is therefore no way to shape blur on Windows 11.

### `SetWindowRgn` + `CreateRoundRectRgn`

- It clips everything, the backdrop included: "The system does not display any portion of a window that lies outside of the window region" ([SetWindowRgn](https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-setwindowrgn)).
- Downsides:
  - A region window "cannot ever be rounded" by DWM ([Apply rounded corners](https://learn.microsoft.com/en-us/windows/apps/desktop/modernize/ui/apply-rounded-corners)).
  - GDI regions are whole pixels, so the corners are aliased and jagged. Inference from how GDI regions work.
  - The DWM shadow leaked past a hand-cut region in PowerToys (`AltWindowCycle.cpp` 776-783).
  - Region coordinates are physical pixels relative to the window, and the system owns the handle after the call. It must be rebuilt on every `WM_SIZE` and DPI change.
  - Note that Tauri already puts a `SetWindowRgn` on its own resize child window (`tauri-runtime-wry-2.12.5/src/undecorated_resizing.rs:421-450`), not on the top-level window. That one doesn't affect rounding (inference).
- PowerToys keeps a region only as a fallback where DWM doesn't round: older Windows, remote sessions ([PR #50494](https://github.com/microsoft/PowerToys/pull/50494) review thread).

### CSS `backdrop-filter`

- The spec builds the backdrop from content painted between the element and its nearest Backdrop Root, and "the root element of the document (HTML)" is always one ([Filter Effects 2, Backdrop Root](https://drafts.csswg.org/filter-effects-2/#BackdropRoot)). The desktop behind a transparent WebView2 is outside the document, so CSS can't blur it. Confidence: high.

## 4. What tao's undecorated window really is

- Styles (`tao-0.37.3/src/platform_impl/windows/window_state.rs:239-298`): always `WS_CAPTION | WS_CLIPSIBLINGS | WS_SYSMENU` and `WS_EX_WINDOWEDGE`. `WS_SIZEBOX` (= `WS_THICKFRAME`) when resizable. `WS_EX_NOREDIRECTIONBITMAP` for `no_redirection_bitmap`. `WS_POPUP` only for owned windows (`window.rs:1292`). Notes are therefore overlapped windows with caption and thick-frame styles. They are not `WS_POPUP`.
- Frame removal is all in `WM_NCCALCSIZE` (`event_loop.rs:2080-2140`):
  - `shadow(false)`: the handler returns 0 with the client rect unchanged, so the whole window is client area. This is Microsoft's "Empty non-client area" case, not rounded by policy.
  - `shadow(true)`: it shrinks the client rect by `calculate_window_insets`: `SM_CXSIZEFRAME + SM_CXPADDEDBORDER` on the left, right and bottom, and 1px (scaled by DPI) on top on Windows 11 (`util.rs:419-448`). The real frame comes back, Windows 11 rounds and shadows the window, and the side and bottom resize handles move outside the paper. tao's own doc says this "causes a thin 1px line to appear on the top of the window".
- Tauri's resize helper (`undecorated_resizing.rs`): with `shadow(false)` a child window takes a `SM_CXFRAME`-wide strip _inside_ the client area on all four sides. With `shadow(true)` it covers only the top strip (`only_top`, line 435). With no margin, `shadow(false)` would make the outer ~4-8px of the paper resize instead of click.
- tao rewrites `GWL_STYLE` / `GWL_EXSTYLE` from its own flags on any flag change. DWM attributes are not styles, so tao never clears them (inference from `apply_diff`).

Confidence: high (source).

## 5. The inactive-window problem, and why Tauri makes the fix tricky

- tao turns `WM_NCACTIVATE` into focus: `wparam != 0` means active. It calls `gain_active_focus` / `lose_active_focus`, which become Tauri's `Focused` events, then passes the message to `DefWindowProc` (`event_loop.rs:1729-1740`). The note page and `set_low_memory` hang off those events.
- PowerToys simply sends `WM_NCACTIVATE(TRUE)` to its window. Doing that to a note would make tao report a fake focus. A Tauri-safe version (untested) is a subclass (`SetWindowSubclass`, `windows` feature `Win32_UI_Shell`) on the note's HWND. On `WM_NCACTIVATE` with `wParam == FALSE`, call `DefSubclassProc` first so tao sees the real change. Then call `DefWindowProcW(hwnd, WM_NCACTIVATE, TRUE, 0)` directly, which skips tao's handler and tells DWM to draw the window as active. Return `TRUE` so the deactivation goes ahead, as required: "it must return TRUE to direct the system to complete the change of active window" ([WM_NCACTIVATE](https://learn.microsoft.com/en-us/windows/win32/winmsg/wm-ncactivate)).
- Risks: a Win32 trick that Microsoft doesn't document for this purpose; Windows may re-send the message; Battery Saver and Transparency effects off still force solid. Confidence: low until spiked.
- First check whether it's needed at all. The spike may have looked at a focused note. Put an unfocused, 65%-paper note over a busy window and see whether it stays frosted.

## 6. Does the window have to be exactly the paper?

Yes. DWM rounds and clips the window's own rectangle, and the backdrop fills that rectangle. With the 8px transparent margin, the clipped acrylic shape is 8px bigger than the paper on every side, whatever the corner setting. Concretely:

- `MARGIN` becomes 0 in `notes.rs`, and the note page drops `p-2`.
- The paper drops `shadow-note`. DWM's shadow replaces it.
- The paper should drop `rounded-md` too, or keep a radius no larger than DWM's. A CSS radius larger than DWM's would leave acrylic slivers in the corners. A smaller one is clipped by DWM anyway. Dropping it lets DWM's shape win at every DPI.
- Saved note sizes and positions include the old margin. Existing notes would grow or shift by 8px unless the stored geometry is migrated (inference; check how the page saves position and size).
- With `shadow(true)`, Tauri's outer size and position include the invisible resize frame. Use the inner (client) size and position for saved geometry (inference).

## Recommendation

Use DWM's own frame and corners, and make the window the paper. In order:

1. **Window builder** (`build_note_window`): keep `decorations(false)`, `transparent(true)`, `no_redirection_bitmap(true)`, `visible(false)`, `maximizable(false)`. Change to `shadow(true)`. Size is `NOTE_SIZE` / `NOTE_MIN_SIZE` with `MARGIN = 0`. Either keep `.effects(Effect::Acrylic)` (it is `DWMSBT_TRANSIENTWINDOW` on this build) or set the attribute yourself in step 2. The second gives one place for all DWM calls and a clean error on builds before 22621.
2. **Right after `build()`**, in a new `win32::apply_note_frame(&window, dark)`:
   1. `DwmSetWindowAttribute(hwnd, DWMWA_USE_IMMERSIVE_DARK_MODE, &BOOL(dark))`, so the acrylic tint follows the app theme. Re-run on theme change.
   2. `DwmSetWindowAttribute(hwnd, DWMWA_WINDOW_CORNER_PREFERENCE, &DWMWCP_ROUND)`.
   3. `DwmSetWindowAttribute(hwnd, DWMWA_BORDER_COLOR, &COLORREF(0xFFFFFFFE))` (`DWMWA_COLOR_NONE`), or the paper colour if a hairline looks better.
   4. `DwmSetWindowAttribute(hwnd, DWMWA_SYSTEMBACKDROP_TYPE, &DWMSBT_TRANSIENTWINDOW)`. Only when the blur setting is on and the build is 22621 or later; `DWMSBT_NONE` turns it off again.
   5. `SetWindowPos(hwnd, None, 0, 0, 0, 0, SWP_FRAMECHANGED | SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE)`, which PowerToys uses so DWM applies the attributes at once. `hide_from_alt_tab` already does this, so call it after steps 1-4.
   6. Do not call `SetWindowRgn` on the note window.
3. **Note page**: drop the `p-2` wrapper padding, `shadow-note` and `rounded-md` on the paper (or reduce the radius to ≤ DWM's). Keep the paper semi-transparent only while the blur setting is on.
4. **Fallbacks**: on Windows 10 and Windows 11 before 22621, hide the blur switch and ship opacity only. Under RDP or in a VM, DWM doesn't round; the note is then square but otherwise fine.

### Spike, ranked

1. **Option A as above** (`shadow(true)`, no margin, the four DWM attributes). Check: corners clean with no acrylic outside them, at 100% and 150%. The 1px top line is gone or acceptable with `DWMWA_COLOR_NONE`. Resizing from the sides and corners works. Light and dark themes both look right. Nothing grows after hide/show (tao 0.37.2/0.37.3 fixed the shadow-size bugs).
2. **Unfocused frost**: with Option A, unfocus the note over a busy window. If it goes solid, try the `WM_NCACTIVATE` subclass from section 5 and confirm Tauri's `Focused` events still fire correctly. If that fails, the setting can only be "frost while focused", which fights the opacity rule. That is a product decision.
3. **Option B** if A's 1px top line or frame can't be hidden: `shadow(false)`, no margin, PowerToys' recipe: `DwmExtendFrameIntoClientArea(hwnd, &MARGINS { -1, -1, -1, -1 })` (or all 1s like `window-shadows`; needs the `Win32_UI_Controls` feature), then the same DWM attributes. Downside: Tauri's resize strip sits on the outer few pixels of the paper.
4. **Last resort**: `SetWindowRgn(hwnd, CreateRoundRectRgn(0, 0, w + 1, h + 1, 2r, 2r), TRUE)` in physical pixels, rebuilt on resize and DPI change. Expect jagged corners and a possible shadow sliver. Ship it only if 1 and 3 fail and slightly rough corners are acceptable.

Don't spend time on `Effect::Blur` (undocumented accent API, laggy on 22621, whole rectangle), the Tauri `radius` option (macOS only), `DwmEnableBlurBehindWindow` regions (no blur since Windows 8) or CSS `backdrop-filter` (can't see the desktop).

## Outcome (spike 2, 2026-11-28)

Built the recommendation as a throwaway spike (`shadow(true)`, no margin, the four DWM attributes, plus option B and the `WM_NCACTIVATE` subclass), and the author tried it:

- **Corners:** option A clipped the acrylic to Windows' rounded corners. A very thin border was still visible.
- **Unfocused notes:** in every variant, the subclass trick included, the acrylic turned solid when the note lost focus. That makes it useless for notes, which are unfocused most of the time.

The blur is filed for later; the spike branches are deleted. The note opacity slider shipped on its own.
