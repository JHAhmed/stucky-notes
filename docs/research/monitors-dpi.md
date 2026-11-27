# Monitors, DPI and restoring note windows (Tauri 2, Windows 11)

Researched 2026-11-27 against Tauri 2.12.7 (`tauri-runtime-wry` 2.12.5, which depends on `tao ^0.37.0`; tao 0.37.3 is the current 0.37.x release), `@tauri-apps/api` on the `dev` branch, `tauri-plugin-window-state` 2.5.1, and Microsoft Learn.

Confidence labels: **High** = read in source code or official reference. **Medium** = official source, but my inference about how it applies here. **Low** = third-party report or untested assumption.

## TL;DR for Stucky Notes

1. Store the **physical** outer position (`i32`) and **physical** inner size (`u32`), plus the scale factor at save time and a monitor fingerprint. Restore with `PhysicalPosition` and `PhysicalSize`. Avoid logical coordinates for anything that crosses monitors.
2. Do not use `Monitor.name` as a persistent key. On Windows it is the GDI name `\\.\DISPLAYn`, an enumeration label that gets reused. If you need identity, read the monitor device interface path in Rust with `EnumDisplayDevicesW(..., EDD_GET_DEVICE_INTERFACE_NAME)`. The restore algorithm should work on geometry alone and treat identity only as a hint.
3. Create every note with `visible(false)`, apply position then size in physical pixels, and call `show()` after that, ideally once the page has painted.
4. Check visibility against each monitor's **work area**, and require a grabbable strip of the note to be on screen, not just one corner. If that fails, move the note to the fingerprint-matched monitor, else the nearest one, else the primary. Clamp it into that monitor's work area.
5. Save on `WindowEvent::Moved` / `Resized` in Rust. Debounce per window (about 300 to 500 ms, trailing edge), skip events while minimized, maximized or restoring, and flush on close and exit.

---

## 1. Monitor APIs

### JS (`@tauri-apps/api/window`)

| Function                 | Returns                     | Notes                                                         |
| ------------------------ | --------------------------- | ------------------------------------------------------------- |
| `availableMonitors()`    | `Promise<Monitor[]>`        | since 1.0.0                                                   |
| `currentMonitor()`       | `Promise<Monitor \| null>`  | Monitor the window is on. `null` if it can't be detected.     |
| `primaryMonitor()`       | `Promise<Monitor \| null>`  |                                                               |
| `monitorFromPoint(x, y)` | `Promise<Monitor \| null>`  | since 1.0.0. Coordinate units differ by platform (see below). |
| `cursorPosition()`       | `Promise<PhysicalPosition>` | since 2.0.0, in `core:window:default`                         |

Source: [JS window reference](https://v2.tauri.app/reference/javascript/api/namespacewindow/), [`packages/api/src/window.ts` on dev](https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/window.ts). **High**

`Monitor` fields (JS):

- `name: string | null`. Doc text: "Human-readable name of the monitor".
- `position: PhysicalPosition`. Top-left corner relative to the virtual desktop, in physical pixels.
- `size: PhysicalSize`. Resolution in physical pixels.
- `workArea: { position: PhysicalPosition; size: PhysicalSize }`. Monitor minus taskbar, physical pixels.
- `scaleFactor: number`

There are **no logical fields**. Issue [tauri#15519](https://github.com/tauri-apps/tauri/issues/15519) asked for `logicalPosition`/`logicalSize`/`logicalWorkArea`, and its PR [#15520](https://github.com/tauri-apps/tauri/pull/15520) was described as adding them. The merged commit (`916782601`) only changed doc comments, though, telling callers to convert with `monitor.position.toLogical(monitor.scaleFactor)`. `mapMonitor()` on `dev` still returns only the physical fields. **High** (read from source)

### Rust (`tauri::window::Monitor`, docs.rs 2.12.7)

```rust
pub fn name(&self) -> Option<&String>          // "Returns None if the monitor doesn't exist anymore."
pub fn size(&self) -> &PhysicalSize<u32>
pub fn position(&self) -> &PhysicalPosition<i32>
pub fn work_area(&self) -> &PhysicalRect<i32, u32>
pub fn scale_factor(&self) -> f64
```

Use `AppHandle::available_monitors()`, `primary_monitor()`, `monitor_from_point(x, y)`, and `Window::current_monitor()`. Source: [docs.rs `Monitor`](https://docs.rs/tauri/latest/tauri/window/struct.Monitor.html). **High**

### What the fields are on Windows (tao)

From [`tao/src/platform_impl/windows/monitor.rs`](https://github.com/tauri-apps/tao/blob/dev/src/platform_impl/windows/monitor.rs). **High**

- `name()` is `GetMonitorInfoW(...).szDevice`, a string such as `\\.\DISPLAY1`. `native_identifier()` returns the same string.
- `position()` and `size()` come from `rcMonitor`. On failure they silently return `(0,0)` and `0x0`.
- `scale_factor()` is `GetDpiForMonitor / 96`.
- `available_monitors()` calls `EnumDisplayMonitors`, whose order is unspecified.
- `from_point` uses `MonitorFromPoint(..., MONITOR_DEFAULTTONULL)`, so you get `None` when the point is outside every monitor. `current_monitor` uses `MONITOR_DEFAULTTONEAREST`.
- The internal `MonitorHandle(isize)` wraps an `HMONITOR`. That handle is only valid for the current session and display configuration, and Tauri's `Monitor` struct doesn't expose it anyway.

### Is `name` stable? No.

- Microsoft describes `szDevice` only as "the device name of the monitor being used", and adds that "most applications have no use for a display monitor name". Nothing promises it persists. [MONITORINFOEXW](https://learn.microsoft.com/en-us/windows/win32/api/winuser/ns-winuser-monitorinfoexw). **High**
- `\\.\DISPLAYn` is a per-session GDI source label. Unplugging the monitor that was `DISPLAY1` can renumber the rest, and the number need not match what Settings shows. This is widely reported but I did not find it stated in Microsoft reference docs. [Microsoft Q&A](https://learn.microsoft.com/en-us/answers/questions/1572062/how-to-get-the-monitor-number-displayed-in-the-sys). **Medium**
- A tao issue says outright that the name is the wrong ID: [tao#1102](https://github.com/tauri-apps/tao/issues/1102). The maintainer closed it on 2026-11-02 and said it "can be implemented externally using the hmonitor API we provide". Tauri doesn't surface `hmonitor`, so a Tauri app needs its own Win32 call. **High**
- On macOS, names look like `"Monitor #10145"` ([tauri#14559](https://github.com/tauri-apps/tauri/issues/14559)). Don't key on them there either. **Medium**

### A robust key for "the same monitor"

Options, from most to least stable (Windows):

1. **Monitor device interface path**, e.g. `\\?\DISPLAY#RTD0004#5&5bd6e4c&0&UID261#{e6f07b5f-...}`. Get it with `EnumDisplayDevicesW(szDevice, 0, &dd, EDD_GET_DEVICE_INTERFACE_NAME)`, which puts the "device interface name for GUID_DEVINTERFACE_MONITOR, which is registered by the operating system on a per monitor basis" in `DeviceID` ([EnumDisplayDevicesW](https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-enumdisplaydevicesw)). You can also get it from `QueryDisplayConfig` plus `DisplayConfigGetDeviceInfo(DISPLAYCONFIG_DEVICE_INFO_GET_TARGET_NAME)` as `monitorDevicePath`, along with `monitorFriendlyDeviceName`, `edidManufactureId`, `edidProductCodeId` and `connectorInstance` ([DISPLAYCONFIG_TARGET_DEVICE_NAME](https://learn.microsoft.com/en-us/windows/win32/api/wingdi/ns-wingdi-displayconfig_target_device_name)). To match a target to `szDevice`, compare `DISPLAYCONFIG_SOURCE_DEVICE_NAME.viewGdiDeviceName` ([doc](https://learn.microsoft.com/en-us/windows/win32/api/wingdi/ns-wingdi-displayconfig_source_device_name)). **High** that the APIs exist and return this.
   - Stability: the path embeds the PnP device instance ID. Microsoft says an instance ID "is persistent across system restarts" and "contains serial number information, if supported by the underlying bus, or some kind of location information" ([Instance ID](https://learn.microsoft.com/en-us/windows-hardware/drivers/install/instance-ids)). For monitors the `UID…` part is location-based, so expect the ID to **survive reboots and re-plugging into the same port**. It may **change when the cable moves to another port, dock or GPU**, and possibly when the display driver is reinstalled. **Medium** (inferred from the docs; not tested)
   - It also tells two identical monitors apart, because their locations differ. EDID manufacturer and product codes alone cannot.
2. **EDID manufacturer + product code + `connectorInstance`**. Survives a driver reinstall, but two identical models collide. **Medium**
3. **Geometry fingerprint**: `(position, size, scaleFactor)` of the monitor. It is available from Tauri with no Win32 code. It breaks when the user changes resolution, scale or arrangement, but those are exactly the cases where geometry has to be re-checked anyway. **High** that it's available. **Medium** as a heuristic.

**Recommendation:** store a geometry fingerprint (free) and, optionally, the device path (about 40 lines of `windows`-crate code). Use them only to choose a target monitor when the saved rect is no longer visible. The primary test is always "is the saved rect visible on the current layout?" (section 4).

### Monitor API bugs to know about

- `monitorFromPoint` takes **physical** coordinates on Windows and **logical** ones on macOS: [tauri#12676](https://github.com/tauri-apps/tauri/issues/12676) (open). Tauri's own runtime avoids it for this reason. A comment in `tauri-runtime-wry/src/lib.rs` (2.12.7) says: "Not `Window::monitor_from_point`: on macOS and Linux (GTK) it takes logical coordinates, while callers pass physical ones". More reports: [tauri#14559](https://github.com/tauri-apps/tauri/issues/14559) (open, macOS, always `None`) and [tauri#13338](https://github.com/tauri-apps/tauri/issues/13338). **Do the hit-testing yourself** on `available_monitors()`. **High**
- `available_monitors` / `cursor_position` called off the main thread could crash. Fixed by [tauri#15630](https://github.com/tauri-apps/tauri/pull/15630) (merged 2026-08-12), which queries monitors on the main thread ([tauri#15170](https://github.com/tauri-apps/tauri/issues/15170)). Make sure the lockfile has a 2.12.x release. **High**
- tao returns `0x0` / `(0,0)` instead of an error when `GetMonitorInfoW` fails (source above). Filter out zero-size monitors before using the list. **High**

---

## 2. Logical vs physical coordinates

### What the APIs use

| API                                                                         | Units                                                                   | Source                                                                                 |
| --------------------------------------------------------------------------- | ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `WindowOptions.x/y/width/height` (JS), `tauri.conf.json` `x/y/width/height` | **logical**                                                             | JS reference, `window.ts`                                                              |
| `WebviewWindowBuilder::position(x: f64, y: f64)`, `inner_size(w, h)`        | **logical** (no physical overload)                                      | [docs.rs](https://docs.rs/tauri/latest/tauri/webview/struct.WebviewWindowBuilder.html) |
| `setPosition` / `set_position`                                              | Logical **or** Physical (`Position` enum). Sets the **outer** position. | JS reference                                                                           |
| `setSize` / `set_size`                                                      | Logical **or** Physical. Sets the **inner** size.                       | JS reference                                                                           |
| `outerPosition()`, `innerPosition()`, `innerSize()`, `outerSize()`          | **physical**                                                            | JS reference                                                                           |
| `onMoved` / `WindowEvent::Moved`                                            | `PhysicalPosition<i32>`, the outer (window-rect) position               | tao `WM_WINDOWPOSCHANGED` handler                                                      |
| `onResized` / `WindowEvent::Resized`                                        | `PhysicalSize<u32>`, the client (inner) size                            | tao `WM_SIZE` handler, docs.rs `WindowEvent`                                           |
| `Monitor.*`                                                                 | **physical**                                                            | above                                                                                  |

The builder can't take physical units: [tauri#5228](https://github.com/tauri-apps/tauri/issues/5228) is still open. **High**

### Why to store physical

- Tauri on Windows runs Per-Monitor v2 aware (tao's default, per [tao#1297](https://github.com/tauri-apps/tao/issues/1297)). Microsoft lists "the application seeing the raw pixels of each display" as one effect of PMv2 ([High DPI desktop development](https://learn.microsoft.com/en-us/windows/win32/hidpi/high-dpi-desktop-application-development-on-windows)). The virtual desktop is therefore one physical-pixel space. **High**
- That space has no single logical equivalent when monitors use different scales. [tao#1297](https://github.com/tauri-apps/tao/issues/1297) works an example: primary 1920x1080 at 100%, external 3840x2160 at 150% to its right. Logical x = 1280 is inside **both** monitors (1280 px on the primary, 1920 px on the external), and before the fix, tao picked whichever monitor `EnumDisplayMonitors` listed first. [tao PR #1397](https://github.com/tauri-apps/tao/pull/1397), shipped in **tao 0.37.3** (2026-11-18), now picks the candidate closest to its own origin. Its author calls this "a heuristic, not a real disambiguation". It only affects `WindowBuilder::with_position` at creation. **High**
- `set_outer_position` converts a logical position with the **window's current** scale factor, not the target monitor's. From [tao `windows/window.rs`](https://github.com/tauri-apps/tao/blob/dev/src/platform_impl/windows/window.rs): `position.to_physical::<i32>(self.scale_factor())`. So a hidden window that sits on a 100% monitor and gets `setPosition(LogicalPosition)` for a spot on a 150% monitor lands at the wrong place. `set_inner_size` converts the same way. Physical values bypass the conversion entirely. **High** (read in source)
- `tauri-plugin-window-state` also stores physical `x, y` (from `Moved`) and physical `width, height` (from `inner_size`), and restores them with `PhysicalPosition` / `PhysicalSize` ([plugin `lib.rs`](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/window-state/src/lib.rs)). **High**

The one downside of physical: if the user changes a monitor's scale between sessions (say 100% to 150%), the saved physical size makes the note look smaller. Store `scale_factor` at save time and multiply the size by `new_scale / saved_scale` when the target monitor's scale differs. **Medium** (my design suggestion)

### What happens when a window crosses monitors with different DPI

- Windows sends `WM_DPICHANGED` with a suggested RECT when "the window is moved to a new monitor that has a different DPI" or "the DPI of the monitor hosting the window changes". Apps are expected to apply it with `SetWindowPos` ([WM_DPICHANGED](https://learn.microsoft.com/en-us/windows/win32/hidpi/wm-dpichanged)). Microsoft warns that ignoring it can cause "a recursive dpi-change cycle" and lose the cursor's relative position during a drag ([High DPI guide, Common Pitfalls](https://learn.microsoft.com/en-us/windows/win32/hidpi/high-dpi-desktop-application-development-on-windows)). **High**
- tao's handler (in `event_loop.rs`) computes its own inner size so the **logical** size stays the same (`old_physical.to_logical(old).to_physical(new)`), emits `ScaleFactorChanged { scale_factor, new_inner_size }`, and then calls `SetWindowPos`. On Windows 11 it uses Windows' suggested rect as is; on Windows 10 it adds nudging logic. If "Show window contents while dragging" is off, it keeps the old physical size. **High** (read in source)
- So a note keeps its logical size across monitors, and its **physical** size and position change. The sequence is `ScaleFactorChanged`, then `Resized`, then `Moved`. The save handler must only persist the final state, which the debounce takes care of.

Known bugs (Windows):

| Issue                                                                                                                                                                                       | Symptom                                                                                                                    | Status                                                                                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| [tauri#3610](https://github.com/tauri-apps/tauri/issues/3610)                                                                                                                               | Window grows when dragged across monitors with different DPI                                                               | closed 2022                                                                                                                                   |
| [tauri#6843](https://github.com/tauri-apps/tauri/issues/6843) / [tauri#8499](https://github.com/tauri-apps/tauri/issues/8499)                                                               | Wrong size when created on a monitor with a different DPI; double resize when "Show window contents while dragging" is off | fixed by [tao#858](https://github.com/tauri-apps/tao/pull/858) (2024-01). The creation size now uses the target monitor's scale (tao `init`). |
| [tauri#10263](https://github.com/tauri-apps/tauri/issues/10263), [tauri#12043](https://github.com/tauri-apps/tauri/issues/12043), [tao#1053](https://github.com/tauri-apps/tao/issues/1053) | Window jumps and resizes while dragged between scales on Win11 (23H2/24H2); Win+Shift+Arrow fails                          | fixed by tao#1056 (2025-02-27): the Win10 nudge logic now only runs on Win10                                                                  |
| [tauri#9323](https://github.com/tauri-apps/tauri/issues/9323)                                                                                                                               | `setPosition` onto a monitor with another scale also changes the size (Tauri 1)                                            | closed. The maintainer called the resize Windows' default DPI behaviour.                                                                      |
| [tauri#11718](https://github.com/tauri-apps/tauri/issues/11718)                                                                                                                             | Tauri 2.1.0 treated the initial `x/y` as physical                                                                          | fixed in Nov 2024 (tao "use physical position when creating the window")                                                                      |
| [tauri#11638](https://github.com/tauri-apps/tauri/issues/11638)                                                                                                                             | JS `toLogical`/`toPhysical` returned `y = x` in 2.1.0                                                                      | fixed Nov 2024                                                                                                                                |
| [tao#1297](https://github.com/tauri-apps/tao/issues/1297)                                                                                                                                   | Logical creation position picks a monitor by enumeration order                                                             | fixed in tao 0.37.3 (heuristic)                                                                                                               |
| [tao#816](https://github.com/tauri-apps/tao/issues/816), [tauri#7890](https://github.com/tauri-apps/tauri/issues/7890), [tauri#12167](https://github.com/tauri-apps/tauri/issues/12167)     | macOS mixed-DPI outer position and creation position are wrong                                                             | open/varied, macOS only                                                                                                                       |

All **High** for "reported/fixed as stated". Whether each is fully fixed on your hardware is **Medium**. Test on a real 100% + 150% setup.

---

## 3. Creating a window at a saved position without a flash

### Mechanics (tao, Windows)

- At creation, tao takes the requested **logical** position, converts it with each monitor's own DPI, picks the containing monitor (closest-origin since 0.37.3), and passes physical x/y to `CreateWindowExW`. The inner size is converted with that target monitor's scale. **If no monitor contains the position, tao falls back to `CW_USEDEFAULT`**, meaning the OS picks a spot. Source: `init()` and `position_on_monitor()` in tao `windows/window.rs`. **High**
- `visible: false` → tao calls `set_visible(false)` in `on_create`, so the window is never shown until you call `show()`. **High**
- The official window-state plugin docs say restoring happens after creation, so the window may flash, and recommend `visible: false`. The plugin shows the window after restoring ([plugin guide](https://v2.tauri.app/plugin/window-state/)). The plugin's order is `set_position(Physical)`, then `set_size(Physical)`, then maximize/fullscreen, then `show()` + `set_focus()`. **High**

### Recommended recipe (Rust, in `setup` or a command)

```rust
// saved: x, y (outer, physical i32), w, h (inner, physical u32), scale (f64)
let target = choose_target(&app.available_monitors()?, &saved); // section 4, returns a physical rect
let s = target.monitor_scale;

let win = WebviewWindowBuilder::new(app, label, WebviewUrl::App("note.html".into()))
    .visible(false)
    .decorations(false)
    // Logical hint so CreateWindowExW already lands on the right monitor at the right DPI.
    .position(target.x as f64 / s, target.y as f64 / s)
    .inner_size(target.w as f64 / s, target.h as f64 / s)
    .build()?;

// Re-apply exactly in physical pixels: removes rounding and the tao#1297 ambiguity.
win.set_position(PhysicalPosition::new(target.x, target.y))?;
win.set_size(PhysicalSize::new(target.w, target.h))?;
// Show only when the page says it has painted, e.g. the note page calls `getCurrentWindow().show()`
// after its first render. Keep a fallback timer in Rust in case the page never signals.
```

Why this order:

- Position comes **before** size. If the move crosses a DPI boundary, tao's `WM_DPICHANGED` handler resizes the window to keep its logical size, and the later physical `set_size` overwrites that. Doing size first would let the DPI handler change it again. The plugin uses the same order. **Medium** (inferred from the tao source; I didn't confirm whether `WM_DPICHANGED` fires for a **hidden** window moved with `SetWindowPos`, so test it)
- `set_outer_position` passes `SWP_ASYNCWINDOWPOS` to `SetWindowPos` (tao source). If you read the position back right away to verify it, read it after the event loop has processed the move, or listen for the first `Moved`. **Medium**

### Pitfalls with hidden windows

- **WebView2 white flash on `show()`** for `transparent: true` windows, including `decorations: false` ones: [tauri#14831](https://github.com/tauri-apps/tauri/issues/14831) (closed 2026-07-03), [tauri#14515](https://github.com/tauri-apps/tauri/issues/14515), [tauri#15490](https://github.com/tauri-apps/tauri/issues/15490). The fix is `WebviewWindowBuilder::no_redirection_bitmap(true)`, which "sets `WS_EX_NOREDIRECTIONBITMAP`" and "can avoid the white flash that may appear before the webview content is rendered when using a transparent window" (Windows only, added in [tauri#15410](https://github.com/tauri-apps/tauri/pull/15410), present in 2.12.7). If notes are transparent or shadowed, set it. **High**
- **Hidden windows not receiving Rust → JS events**: [tauri#15652](https://github.com/tauri-apps/tauri/issues/15652) (open, no repro yet). It says a window created `visible: false` can permanently stop receiving `emit` events while `invoke` keeps working, and links the older [tauri#3654](https://github.com/tauri-apps/tauri/issues/3654). For this app, have the page **pull** its note data with `invoke` on load instead of waiting for a pushed event, and run the save logic in Rust. **Medium**
- **Focus stealing** with multiple `visible: false` windows plus `focus: true` (the default): [tauri#14322](https://github.com/tauri-apps/tauri/issues/14322) (open). Create notes with `.focused(false)` and focus only the note the user asked for. **Medium**
- **Resizing while hidden moves the window**: [tao#434](https://github.com/tauri-apps/tao/issues/434) / [tauri#4056](https://github.com/tauri-apps/tauri/issues/4056) (open). Reproduced on macOS; I found no Windows report. Re-assert the position after the size if you see drift. **Low** for Windows
- `prevent_overflow()` on the builder only **shrinks** the window to fit the work area of the monitor at its initial position. It never moves the window ([`tauri-runtime-wry` source](https://github.com/tauri-apps/tauri/blob/tauri-v2.12.7/crates/tauri-runtime-wry/src/lib.rs)), so it can't replace section 4. **High**
- JS permissions: `setPosition`, `setSize` and `show` are **not** in `core:window:default`. Add `core:window:allow-set-position`, `allow-set-size` and `allow-show` (JS reference). **High**

---

## 4. "Is the note visible, and where do we move it?"

### What exists already

- Microsoft advises using the saved position only after checking it, "because the monitor could have been moved or removed from the system" ([Positioning Objects on Multiple Display Monitors](https://learn.microsoft.com/en-us/windows/win32/gdi/positioning-objects-on-multiple-display-monitors)). It suggests `MonitorFromRect` / `GetMonitorInfo` and the **work area**. `SetWindowPlacement` only fixes windows that would be "completely off the screen" ([SetWindowPlacement](https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-setwindowplacement)). **High**
- `tauri-plugin-window-state` calls the position valid if **any of the four corners** lies inside any monitor's **full** rect. Otherwise it skips `set_position` and leaves the window where the OS put it (`MonitorExt::intersects` in the plugin source). **High**
  - Weak points for sticky notes: one corner pixel counts as visible, the taskbar region counts as visible, and when the check fails the note lands at the OS default position. Every rescued note then stacks in the same spot.

### Proposed algorithm (all physical pixels)

```
input:  saved = { x, y, w, h, scale, fp }   // outer pos, inner size, scale, monitor fingerprint
        monitors = available_monitors() minus zero-size entries
        each m = { rect, work, scale, fp }

1. rect R = (x, y, w, h)
   grab   = top strip of R, height = max(24, 32*scale) px, inset 8 px horizontally
            (the note's drag handle; pick the real handle height)

2. VISIBLE if some monitor m satisfies area(grab ∩ m.work) >= 0.5 * area(grab)
   and area(R ∩ m.work) >= min(48*48*m.scale², 0.25 * area(R)).
   If VISIBLE: keep (x, y). If m.scale != saved.scale, set w,h *= m.scale / saved.scale.
   Done.

3. Otherwise pick a target monitor T:
   a. a monitor whose fp matches saved.fp (device path if stored, else same size + scale)
      → translate: keep R's offset relative to the old monitor origin, if it was recorded
   b. else the monitor with the largest area(R ∩ m.rect)   (MonitorFromRect semantics)
   c. else the monitor nearest to R's centre (MONITOR_DEFAULTTONEAREST semantics)
   d. else primary_monitor(), else monitors[0]

4. Rescale size by T.scale / saved.scale. Clamp w,h to T.work minus margin.
   Clamp x into [T.work.left + m, T.work.right - w - m], same for y (m ≈ 8*T.scale).

5. De-stack: if another note restored in this pass already sits within ~8 px of (x, y),
   offset by (24, 24)*T.scale and repeat, wrapping inside T.work.

6. Record that the note was rescued (see "home position" below).
```

Notes on the algorithm:

- Use the **work area**, not the monitor rect, so a note can't hide behind the taskbar (Microsoft's guidance above). **High**
- On Windows the outer rect can extend past the visible frame (invisible resize borders or a shadow). Tauri's own `prevent_overflow` code says "Left and right window shadow counts as part of the window on Windows", and tao adds "hidden offsets" for undecorated windows with shadows. The area thresholds above leave room for a few pixels of negative overhang, so don't require the outer rect to sit fully inside. **Medium**
- Steps 3b and 3c copy what Windows itself does: "CreateWindow(Ex) displays a window on the monitor that contains the largest part of the window", and when a monitor is repositioned the system "positions the window on the monitor that contains the largest part of the original window" (Microsoft positioning doc). **High**
- Write this as one pure function over plain rects so it can be unit-tested without Tauri. Test the mixed-DPI example from tao#1297, a monitor to the **left of or above** the primary (negative coordinates), a removed monitor, and a scale change.

### Home position vs current position (affects the plan)

If you save the rescued position on top of the original, a laptop that is undocked and later re-docked never sends its notes back to the external monitor. tao has no display-change event (no `WM_DISPLAYCHANGE` handling in `windows/event_loop.rs`), and Windows may move windows itself when a monitor goes away, which arrives as an ordinary `Moved`. **Medium**

Consider storing two rects per note:

- `home`: the last rect the user placed (with its monitor fingerprint and scale)
- `current`: where it is now

On launch, use `home` if it passes step 2. Otherwise rescue and update `current` only. Copy `current` into `home` the first time the user drags or resizes the rescued note. Distinguishing a user drag from an OS relocation is hard. One practical signal: Win32 brackets user drags with `WM_ENTERSIZEMOVE`/`WM_EXITSIZEMOVE`, which tao handles internally (`MARKER_IN_SIZE_MOVE`) but doesn't expose. Another is "the move happened while the note had focus". **Low** (design idea, not verified)

Windows 11 also has a per-user "Remember window locations based on monitor connection" setting. I found it described only on third-party sites, not in a Microsoft doc, and I don't know how it interacts with an app that repositions its own windows. **Low**

---

## 5. Listening to move/resize and debouncing saves

### Events

- Rust: `WindowEvent::Moved(PhysicalPosition<i32>)`, `WindowEvent::Resized(PhysicalSize<u32>)` (the client-area size), `WindowEvent::ScaleFactorChanged { scale_factor, new_inner_size }`, `WindowEvent::CloseRequested { api }` ([docs.rs `WindowEvent`](https://docs.rs/tauri/latest/tauri/enum.WindowEvent.html)). Register with `window.on_window_event(...)`. **High**
- JS: `onMoved(EventCallback<PhysicalPosition>)`, `onResized(EventCallback<PhysicalSize>)`, `onScaleChanged(EventCallback<ScaleFactorChanged>)`, all returning `Promise<UnlistenFn>`. These are the `tauri://move` / `tauri://resize` events emitted per window from Rust (`crates/tauri/src/manager/window.rs`). A 2026-10-23 fix ([#16381](https://github.com/tauri-apps/tauri/pull/16381)) made `onScaleChanged` deliver `size` as a real `PhysicalSize`. **High**
- On Windows, `Moved` comes from every `WM_WINDOWPOSCHANGED` without `SWP_NOMOVE`, and `Resized` from every `WM_SIZE` (tao source). A drag therefore produces a stream of events, one per mouse move, when "Show window contents while dragging" is on. **High**

### Where to do it: Rust

Saving belongs in Rust:

- Rust receives the events without going through the webview event channel (see tauri#15652).
- Rust is the side that owns SQLite.
- One handler covers every note window.
- Saving still works if a note's page is reloading or broken.

### Debounce pattern

```rust
// per window: last_seen, last_saved, generation counter, restoring flag
win.on_window_event(move |e| match e {
    WindowEvent::Moved(_) | WindowEvent::Resized(_) | WindowEvent::ScaleFactorChanged { .. } => {
        if state.restoring || w.is_minimized().unwrap_or(false) || w.is_maximized().unwrap_or(false) {
            return;                         // minimized windows report off-screen pos / 0x0 size
        }
        // read the full snapshot from the window rather than mixing event payloads
        let snap = Snapshot {
            pos: w.outer_position()?, size: w.inner_size()?, scale: w.scale_factor()?,
        };
        let gen = state.bump(snap);
        tauri::async_runtime::spawn(async move {
            tokio::time::sleep(Duration::from_millis(400)).await;
            if state.generation() == gen && state.last_saved != snap { db.save(label, snap); }
        });
    }
    WindowEvent::CloseRequested { .. } => state.flush_now(),
    _ => {}
});
// and on RunEvent::ExitRequested / RunEvent::Exit: flush every window's pending snapshot
```

- **Skip events while restoring.** The window-state plugin holds a `RestoringWindowState` mutex during restore, and its `Moved`/`Resized` handlers ignore events while the lock is held (`try_lock().is_ok()`). Otherwise restoring a note triggers a save of an intermediate state. **High**
- **Skip minimized and maximized.** The plugin ignores `Moved` while `is_minimized()`, and ignores `Resized` while minimized or maximized, keeping `prev_x/prev_y` for the pre-maximize spot. Minimized windows report a placeholder position, and Microsoft says window placement uses "workspace coordinates", not screen coordinates ([Old New Thing](https://devblogs.microsoft.com/oldnewthing/20040707-00/?p=102298)). Sticky notes probably can't be maximized, so set `maximizable(false)`. **High** for the plugin behaviour, **Medium** for the reason.
- **Trailing debounce of 300 to 500 ms**, plus **flush on close and exit**. The plugin saves to disk only on `RunEvent::Exit` (it updates the in-memory cache on every event). That approach loses data on a crash or kill, so write to SQLite after the debounce. **High** for the plugin behaviour. The timing value is my suggestion.
- **Coalesce DB writes.** Compare against `last_saved` and skip no-op writes. When many notes move at once (Windows relocating windows after a monitor change), batch the writes into one transaction.
- If you also want the JS side informed (to show coordinates in UI, say), debounce there separately. Don't make JS the source of truth.

### Should we use `tauri-plugin-window-state` instead?

It does what's described above for one rect per window label: physical storage, restore with a corner-in-monitor check, saved to a JSON file on exit. For Stucky Notes it falls short in three ways:

- the state lives in a JSON file, not the app's SQLite DB
- there is no rescue placement or de-stacking (it falls back to the OS default spot)
- state is saved only on exit

Read it as a reference implementation and write ~150 lines of your own. **Medium** (judgement)

---

## Sources

Tauri / tao:

- JS window API reference: https://v2.tauri.app/reference/javascript/api/namespacewindow/
- `packages/api/src/window.ts` (dev): https://github.com/tauri-apps/tauri/blob/dev/packages/api/src/window.ts
- docs.rs `Monitor`: https://docs.rs/tauri/latest/tauri/window/struct.Monitor.html
- docs.rs `WebviewWindowBuilder`: https://docs.rs/tauri/latest/tauri/webview/struct.WebviewWindowBuilder.html
- docs.rs `WindowEvent`: https://docs.rs/tauri/latest/tauri/enum.WindowEvent.html
- tao Windows monitor: https://github.com/tauri-apps/tao/blob/dev/src/platform_impl/windows/monitor.rs
- tao Windows window (init, set_outer_position, position_on_monitor): https://github.com/tauri-apps/tao/blob/dev/src/platform_impl/windows/window.rs
- tao Windows event loop (WM_WINDOWPOSCHANGED, WM_SIZE, WM_DPICHANGED): https://github.com/tauri-apps/tao/blob/dev/src/platform_impl/windows/event_loop.rs
- tao 0.37.3 release notes (PR #1397): https://github.com/tauri-apps/tao/releases/tag/tao-v0.37.3
- tauri-runtime-wry 2.12.7 (prevent_overflow, monitor_from_point comment): https://github.com/tauri-apps/tauri/blob/tauri-v2.12.7/crates/tauri-runtime-wry/src/lib.rs
- window-state plugin source: https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/window-state/src/lib.rs
- window-state plugin guide: https://v2.tauri.app/plugin/window-state/
- Issues: tao#1297, tao#1102, tao#1053, tao#434, tao#816; tauri#3610, #4056, #5228, #6843, #8499, #9323, #10263, #11638, #11718, #12043, #12676, #13338, #14322, #14515, #14559, #14831, #15170, #15490, #15519, #15652 (linked inline above)

Microsoft:

- High DPI desktop application development: https://learn.microsoft.com/en-us/windows/win32/hidpi/high-dpi-desktop-application-development-on-windows
- WM_DPICHANGED: https://learn.microsoft.com/en-us/windows/win32/hidpi/wm-dpichanged
- Positioning objects on multiple display monitors: https://learn.microsoft.com/en-us/windows/win32/gdi/positioning-objects-on-multiple-display-monitors
- SetWindowPlacement: https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-setwindowplacement
- MONITORINFOEXW: https://learn.microsoft.com/en-us/windows/win32/api/winuser/ns-winuser-monitorinfoexw
- EnumDisplayDevicesW: https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-enumdisplaydevicesw
- DISPLAYCONFIG_TARGET_DEVICE_NAME: https://learn.microsoft.com/en-us/windows/win32/api/wingdi/ns-wingdi-displayconfig_target_device_name
- DISPLAYCONFIG_SOURCE_DEVICE_NAME: https://learn.microsoft.com/en-us/windows/win32/api/wingdi/ns-wingdi-displayconfig_source_device_name
- Device instance IDs: https://learn.microsoft.com/en-us/windows-hardware/drivers/install/instance-ids
- Old New Thing, minimized window placement: https://devblogs.microsoft.com/oldnewthing/20040707-00/?p=102298
