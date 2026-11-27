# Frameless, transparent, z-ordered note windows on Windows 11 (Tauri 2)

Research date: 2026-11-27. Versions checked: `tauri` 2.12.7 (released 2026-11-18), `tauri-runtime-wry` 2.12.5, `tao` 0.38 (0.38.0 released 2026-11-24), `wry` 0.58.2. Sources are the Tauri v2 docs, the `tauri-apps/tauri`, `tao`, `wry` and `plugins-workspace` source trees on their default branch, their GitHub issues, and Microsoft Learn.

"Source" below means the code was read at the version above. "Inference" means a conclusion drawn from that code that has not been run. Verify those on a real machine before relying on them.

## TL;DR for Stucky Notes

- Recommended base window options: `decorations: false`, `transparent: true`, `shadow: false`, `skipTaskbar: true`, `maximizable: false`, `noRedirectionBitmap: true` (Windows), plus `minWidth`/`minHeight`. Set `html, body { background: transparent }` and draw the note (rounded corners, own shadow) in CSS inside a small inset.
- Dragging: use `data-tauri-drag-region="deep"` on the note header (or the whole note), with `data-tauri-drag-region="false"` on the editor. Grant `core:window:allow-start-dragging`. `core:window:default` does **not** include it.
- Resizing: Tauri 2 already gives undecorated, resizable windows native resize borders on Windows. With `shadow: false` they sit _inside_ the client area (a strip about `SM_CXFRAME` wide). For a visible grip, call `startResizeDragging('SouthEast')`, which needs `core:window:allow-start-resize-dragging`.
- On top / on desktop: tao keeps the two flags independent and forces `HWND_BOTTOM` on every z-order change while always-on-bottom is set. **Always clear the old flag before setting the new one.** Best done in a single Rust command.
- `skipTaskbar` only removes the taskbar button (`ITaskbarList::DeleteTab`). Notes **still show in Alt+Tab**. Hiding them from Alt+Tab needs `WS_EX_TOOLWINDOW`, which Tauri won't add, so set it yourself via `hwnd()`.
- Win+D / "Show desktop" hides always-on-bottom notes. No Tauri option prevents that.

## 1. Transparency on Windows 11 with WebView2

### Config

`tauri.conf.json` window (or the same keys on `new WebviewWindow(label, {...})` / `WebviewWindowBuilder`):

```json
{
	"label": "note-<id>",
	"decorations": false,
	"transparent": true,
	"shadow": false,
	"noRedirectionBitmap": true,
	"skipTaskbar": true,
	"maximizable": false,
	"resizable": true,
	"minWidth": 160,
	"minHeight": 120
}
```

CSS:

```css
html,
body {
	background: transparent;
	margin: 0;
	overflow: hidden;
}
.note {
	border-radius: 8px; /* own background, own box-shadow, inset a few px */
}
```

What each part does:

- **`transparent: true`.** wry sets the WebView2 default background colour to `(0,0,0,0)` when the webview is transparent (`wry/src/webview2/mod.rs`, `background_color = if attributes.transparent { Some((0,0,0,0)) }`, and later `set_background_color(controller, (0,0,0,0))`). After that, any opaque area comes from your own CSS. When a transparent window still shows a background, the maintainers point to CSS: open devtools and check each element ([tauri#14301](https://github.com/tauri-apps/tauri/issues/14301)). Confidence: high (source).
- **`backgroundColor` is not a substitute for translucency.** The wry docs say that on Windows "translucent colors are not supported so any alpha value other than `0` will be replaced by `255`". The Tauri config docs say the alpha channel "is ignored for the window layer" and is "ignored for the webview layer" if not 0 (`tauri-utils/src/config.rs`, `background_color`). Semi-transparent notes therefore have to be done in CSS (`rgba(...)` on `.note`) on a fully transparent window. Confidence: high (docs and source).
- **`noRedirectionBitmap: true`** (new in tauri 2.12.0, [PR #15410](https://github.com/tauri-apps/tauri/pull/15410)) sets `WS_EX_NOREDIRECTIONBITMAP`. The docs say "This can avoid the white flash that may appear before the webview content is rendered when using a transparent window. **Windows only**." It is exposed in the config and in JS `WindowOptions.noRedirectionBitmap`. It fixes the long-standing white flash reported in [tauri#14515](https://github.com/tauri-apps/tauri/issues/14515) and [tauri#6775](https://github.com/tauri-apps/tauri/issues/6775). Microsoft describes the style as "The window does not render to a redirection surface" ([Extended Window Styles](https://learn.microsoft.com/en-us/windows/win32/winmsg/extended-window-styles)). Confidence: high that the option exists, medium that it removes the flash on every GPU.

### Known bugs and artifacts

| Symptom                                                                                                                                                | Status                                                                                                                                                                                         | Notes                                                                                                                                                                                    |
| ------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| White flash when a transparent window is created or shown                                                                                              | Mitigated                                                                                                                                                                                      | Use `noRedirectionBitmap` (2.12.0+). Before 2.12, the workaround was to pre-create hidden windows ([#14515](https://github.com/tauri-apps/tauri/issues/14515) comments).                 |
| Native title bar flashes at startup on transparent undecorated windows                                                                                 | Fixed in tao 0.37.0 ([tao#1296](https://github.com/tauri-apps/tao/pull/1296), [tao#1240](https://github.com/tauri-apps/tao/issues/1240))                                                       | Mostly seen on AMD GPUs and under rendering load. Maintainers noted the white flash went away with `with_no_redirection_bitmap(true)` but the title bar did not, hence the separate fix. |
| Title bar visible, ghosting on drag, with `decorations:false + transparent:true`                                                                       | Closed ([tao#1176](https://github.com/tauri-apps/tao/issues/1176), [wry#1658](https://github.com/tauri-apps/wry/issues/1658), [tauri#14859](https://github.com/tauri-apps/tauri/issues/14859)) | Reported against tao 0.34.x. Retest on 0.38.                                                                                                                                             |
| Undecorated window gets a native title bar after losing focus **in fullscreen**                                                                        | **Open** ([tao#1423](https://github.com/tauri-apps/tao/issues/1423), 2026-11-12)                                                                                                               | Doesn't affect notes unless you use fullscreen.                                                                                                                                          |
| Transparent always-on-top window sporadically renders black, or the wallpaper turns black (Win10, when toggling `setIgnoreCursorEvents` or minimizing) | **Open** ([tauri#15947](https://github.com/tauri-apps/tauri/issues/15947))                                                                                                                     | Composition race. Relevant if click-through is used.                                                                                                                                     |
| Black border on right/bottom (Win10, transparent, no shadow, during resize)                                                                            | Closed without a fix ([tauri#14823](https://github.com/tauri-apps/tauri/issues/14823))                                                                                                         | Watch for it on Win10.                                                                                                                                                                   |
| Client height grows by ~43 px per save/restore cycle (hidden, undecorated, **with shadow**, 150% scale)                                                | Fixed in tao 0.37.2 ([tao#1359](https://github.com/tauri-apps/tao/issues/1359), [PR #1361](https://github.com/tauri-apps/tao/pull/1361))                                                       | Relevant to restoring saved note sizes.                                                                                                                                                  |
| Min/max size wrong for undecorated windows **with shadows**                                                                                            | Fixed in tao 0.37.3 ([PR #1436](https://github.com/tauri-apps/tao/pull/1436))                                                                                                                  |                                                                                                                                                                                          |

### `shadow` and DWM rounded corners

- Documented behaviour (`config.rs` and `window.ts` `setShadow`): on Windows, `shadow: false` has no effect on decorated windows. `shadow: true` "will make undecorated window have a 1px white border, and on Windows 11, it will have a rounded corners." tao adds: "Enabling the shadow causes a thin 1px line to appear on the top of the window" (`tao/src/platform/windows.rs`). **`shadow` defaults to `true`.** Confidence: high.
- So the options are:
  - **`shadow: true`**: DWM shadow, DWM rounded corners on Win11, a 1 px system border you can't remove (open feature request [tauri#13134](https://github.com/tauri-apps/tauri/issues/13134); a maintainer says there is "no good known way" with Win32 apart from faking it), and native resize handles _outside_ the client area. Transparent pixels inside the window still show the rectangular border and shadow, so CSS-rounded notes look boxed ([tauri#9287](https://github.com/tauri-apps/tauri/issues/9287), open).
  - **`shadow: false`**: no border, no DWM shadow, square window. Draw rounded corners and the shadow in CSS inside an inset. Most community reports converge on this for transparent widgets ([#9287](https://github.com/tauri-apps/tauri/issues/9287), [#14636](https://github.com/tauri-apps/tauri/issues/14636)). One "shadow:false is broken" report ([#14657](https://github.com/tauri-apps/tauri/issues/14657)) could not be reproduced by maintainers and was closed.
- Microsoft: Win11 rounds windows automatically only when they keep frame styles or a 1 px non-client border. Windows that use "Per-pixel alpha layering" or "Window regions" "cannot ever be rounded", and nothing is rounded when maximized or snapped. You can request rounding with `DwmSetWindowAttribute(hwnd, DWMWA_WINDOW_CORNER_PREFERENCE, DWMWCP_ROUND/ROUNDSMALL/DONOTROUND)`, but "the API is a hint" ([Apply rounded corners](https://learn.microsoft.com/en-us/windows/apps/desktop/modernize/ui/apply-rounded-corners)). Confidence: high for the docs. Whether `DWMWCP_ROUND` does anything on a `shadow:false` Tauri window is untested (inference: probably not, since there is no non-client frame).

## 2. Dragging

### `data-tauri-drag-region`

Behaviour taken from the injected script `crates/tauri/src/window/scripts/drag.js` (default branch):

- The script listens for `mousedown`. Left button with `detail === 1` invokes `plugin:window|start_dragging`. With `detail === 2` (double click) it invokes `plugin:window|internal_toggle_maximize`.
- Attribute values:
  - bare / `""` / `"true"`: only direct clicks on that element (the event target itself) start a drag.
  - `"deep"` (added in 2.11.0, [PR #15062](https://github.com/tauri-apps/tauri/pull/15062)): clicks anywhere in the subtree start a drag.
  - `"false"` (2.5.1+): blocks dragging at that element and its ancestors.
- Clickable elements block dragging unless they carry the attribute themselves: `A, BUTTON, INPUT, SELECT, TEXTAREA, LABEL, SUMMARY`, `contenteditable` other than `"false"`, `tabindex` other than `-1`, and roles `button, link, menuitem, tab, checkbox, radio, switch, option`. **A `contenteditable` note body therefore won't start drags**, which is what we want.
- The [window customization docs](https://v2.tauri.app/learn/window-customization/) still describe only the "applies only to the element it is directly on" behaviour and do not mention `deep` or `false`. The source is newer than the docs.
- Double-click maximize: `internal_toggle_maximize` only acts when the window `is_resizable()`, and only maximizes when `is_maximizable()` (`crates/tauri/src/window/plugin.rs`). 2.11.3 fixed the double-click maximizing even when `maximizable` was false ([PR #15550](https://github.com/tauri-apps/tauri/pull/15550)). **Set `maximizable: false`** so a double click on a note header does nothing. Confidence: high (source).

### `startDragging()`

Use it when you need custom logic, for example a drag threshold or no drag on double click:

```ts
el.addEventListener('mousedown', (e) => {
	if (e.buttons === 1 && e.detail === 1) getCurrentWindow().startDragging();
});
```

(Pattern from the [window customization docs](https://v2.tauri.app/learn/window-customization/).) tao 0.37.3 fixed `drag_window`/`drag_resize_window` when called from a non-main thread on Windows ([PR #1400](https://github.com/tauri-apps/tao/pull/1400)).

### `app-region: drag`

The docs suggest `*[data-tauri-drag-region] { app-region: drag; }` on Windows for touch and pen. wry enables WebView2 `IsNonClientRegionSupportEnabled` (`wry/src/webview2/mod.rs`), so the CSS is honoured. Tauri reverted adding it automatically because "Doesn't allow right click, as it will always show the system context menu" and it treats the whole area as a title bar, so buttons inside stop working (tauri changelog 2.0.0-beta.22, [PR #9860](https://github.com/tauri-apps/tauri/pull/9860)). For notes with a custom context menu, avoid it, or apply it only to a thin handle. Open related bugs: touchscreen dragging ([tauri#4746](https://github.com/tauri-apps/tauri/issues/4746)), and `proxyUrl` breaking drag regions on Windows ([tauri#14858](https://github.com/tauri-apps/tauri/issues/14858)).

### Permissions (capabilities)

`core:window:default` contains only getters plus `allow-internal-toggle-maximize` (`crates/tauri/permissions/window/autogenerated/reference.md`). Each method's JSDoc says "Requires the `core:window:allow-…` permission (not included in `core:window:default`)". A note capability should look like this:

```json
{
	"identifier": "notes",
	"windows": ["main", "note-*"],
	"permissions": [
		"core:default",
		"core:window:allow-start-dragging",
		"core:window:allow-start-resize-dragging",
		"core:window:allow-set-always-on-top",
		"core:window:allow-set-always-on-bottom",
		"core:window:allow-set-size",
		"core:window:allow-set-position",
		"core:window:allow-set-min-size",
		"core:window:allow-set-focus",
		"core:window:allow-close",
		"core:window:allow-show",
		"core:window:allow-hide",
		"core:webview:allow-create-webview-window"
	]
}
```

- `windows` "Can be a glob pattern" (`tauri-utils/src/acl/capability.rs`), so `note-*` covers runtime-created notes.
- Creating windows from JS needs `core:webview:allow-create-webview-window`. The [capabilities docs](https://v2.tauri.app/security/capabilities/) advise exposing window creation "to higher privileged windows only". Doing creation in Rust avoids granting it to every note.

Confidence: high.

## 3. Resizing frameless windows

- **Yes, Tauri 2 provides resize borders for undecorated windows on Windows.** `tauri-runtime-wry` attaches `undecorated_resizing::attach_resize_handler` whenever a window is `resizable && !decorated`, and re-attaches or detaches on `setResizable`/`setDecorations`/`setShadow` (`crates/tauri-runtime-wry/src/lib.rs`). The handler creates a child HWND (`TAURI_DRAG_RESIZE_BORDERS`) that answers `WM_NCHITTEST` (`undecorated_resizing.rs`):
  - **`shadow: false`**: edge and corner hit testing inside the client area, `SM_CXFRAME`/`SM_CYFRAME` wide for the window's DPI. Content in that strip (for example a scrollbar at the very edge) is not clickable.
  - **`shadow: true`**: native handles outside the client area, from the DWM frame (tauri 2.3.0 / tao [PR #1052](https://github.com/tauri-apps/tao/pull/1052)), plus a top strip inside the client area.
  - If `WS_SIZEBOX` is absent (`resizable: false`), the handler passes everything through.
  - Since tauri 2.0.0-beta.23 this is native: no cursor flicker, and resizing from the top works even over a drag region.
  - Confidence: high (source).
- **Transparent margins:** with `shadow:false` and CSS-inset notes, the resize strip lies over the transparent margin. That is fine visually, but the margin must be wide enough to contain it, or you lose a few pixels of note edge to it. Inference.
- **`startResizeDragging(direction)`** (permission `core:window:allow-start-resize-dragging`, added in 2.0.0-beta.16) uses directions `East | North | NorthEast | NorthWest | South | SouthEast | SouthWest | West`. Use it for a visible bottom-right grip:

  ```ts
  grip.addEventListener('mousedown', (e) => {
  	if (e.button === 0) getCurrentWindow().startResizeDragging('SouthEast');
  });
  ```

- **Min/max size**: `minWidth`/`minHeight`/`maxWidth`/`maxHeight` in logical pixels in the config, `setMinSize`/`setMaxSize`/`setSizeConstraints` at runtime. tao 0.37.3 fixed the constraints for undecorated windows _with shadows_.
- **Avoid the `unstable` Cargo feature.** Resizing undecorated windows breaks with it on Windows ([tauri#12207](https://github.com/tauri-apps/tauri/issues/12207), open), and so does Alt+Tab focus ([tauri#13466](https://github.com/tauri-apps/tauri/issues/13466), open).

## 4. `alwaysOnTop` and `alwaysOnBottom` at runtime

### How tao implements them on Windows

Read from `tao/src/platform_impl/windows/{window.rs,window_state.rs,event_loop.rs}`:

- Both are bits in tao's `WindowFlags` (`ALWAYS_ON_TOP`, `ALWAYS_ON_BOTTOM`), set independently. **Nothing in tao or Tauri clears one when the other is set.**
- Turning on top on or off: `SetWindowPos(HWND_TOPMOST | HWND_NOTOPMOST, SWP_ASYNCWINDOWPOS|SWP_NOMOVE|SWP_NOSIZE|SWP_NOACTIVATE)`.
- Turning on bottom on or off: `SetWindowPos(HWND_BOTTOM | HWND_NOTOPMOST, …same flags)`.
- `WM_WINDOWPOSCHANGING`: **while `ALWAYS_ON_BOTTOM` is set, every incoming position change gets `hwndInsertAfter = HWND_BOTTOM`.** This dates back to the original feature ([tao PR #522](https://github.com/tauri-apps/tao/pull/522), 2022).

### Consequences

Verified against Microsoft's [SetWindowPos](https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-setwindowpos) docs. Confidence: medium; reasoned from source and docs, not run.

1. **Clicking an always-on-bottom note activates it (keyboard focus, caret) but does not raise it.** Activation normally moves a window to the top, and the hook rewrites that to `HWND_BOTTOM`. MS: "An application cannot activate an inactive window without also bringing it to the top of the Z order". tao overrides the z-order part. Result: you can type into a note that is partly covered by other apps. Possibly also a brief flicker as it is raised and re-lowered (unverified).
2. **It does stay under other windows.** Every z-order change that reaches the window is forced to the bottom. Moves and resizes typically use `SWP_NOZORDER`, which makes Windows ignore `hwndInsertAfter`, so dragging a note doesn't change stacking.
3. **Switching order matters.**
   - Bottom to top: if you call `setAlwaysOnTop(true)` while the bottom flag is still set, the `HWND_TOPMOST` request is rewritten to `HWND_BOTTOM`. MS: "If a topmost window is repositioned to the bottom (HWND_BOTTOM)… it is no longer topmost." The note ends up at the bottom while tao believes it is on top. Calling `setAlwaysOnBottom(false)` afterwards issues `HWND_NOTOPMOST`, which "has no effect if the window is already a non-topmost window".
   - Top to bottom: `setAlwaysOnBottom(true)` while topmost works, because `HWND_BOTTOM` strips topmost. But tao's `ALWAYS_ON_TOP` flag stays set and goes stale.
   - **Rule: clear the old flag first, then set the new one.** Bottom to top: `setAlwaysOnBottom(false)` then `setAlwaysOnTop(true)`. Top to bottom: `setAlwaysOnTop(false)` then `setAlwaysOnBottom(true)`.
   - Do it in one Rust command, so the two calls are queued in order onto the main thread. Two separate JS `invoke`s are async, and ordering between them is not something the API promises.
4. **Creating a note already on the desktop.** [tauri#9597](https://github.com/tauri-apps/tauri/issues/9597): a window created with `always_on_bottom(true)` and focus is placed on top until it loses focus. The maintainer's fix is `.focused(false)`. A `maximized(true)` variant flickers. Note tao 0.37.1: windows built with `with_focused(false)` now **get focus on `set_visible(true)`**. So create desktop notes with `focus: false` and visible, or call `setAlwaysOnBottom(true)` again after show. Retest on 0.38.
5. **Win+D / "Show desktop" hides always-on-bottom notes, even with `minimizable: false`** ([tauri#14461](https://github.com/tauri-apps/tauri/issues/14461), open, labelled upstream). A maintainer observed it only survives with _both_ `minimizable(false)` and `always_on_top(true)`. Real "on the desktop" widgets (parented to `WorkerW`/`Progman`) are out of scope for core Tauri ([tauri#4261](https://github.com/tauri-apps/tauri/issues/4261), pointed to [tauri-plugin-wallpaper](https://github.com/meslzy/tauri-plugin-wallpaper)). See also [tauri#14024](https://github.com/tauri-apps/tauri/issues/14024), open.
6. Always-on-top windows can be covered by the taskbar or flyouts in some setups (PowerToys was suspected); maintainers couldn't reproduce ([tauri#11176](https://github.com/tauri-apps/tauri/issues/11176), open).

Permissions: `core:window:allow-set-always-on-top`, `core:window:allow-set-always-on-bottom`.

## 5. `skipTaskbar`, Alt+Tab, and combinations

- tao implements `skip_taskbar` as `ITaskbarList::DeleteTab(hwnd)` (and `AddTab` to undo), applied after creation and re-applied when Explorer broadcasts `TaskbarCreated` (`tao/src/platform_impl/windows/window.rs`, `event_loop.rs`). The window keeps `WS_EX_APPWINDOW` (`ON_TASKBAR` flag for unowned windows). Confidence: high (source).
- **Alt+Tab: notes will still appear.** Microsoft: `WS_EX_TOOLWINDOW` "does not appear in the taskbar or in the dialog that appears when the user presses ALT+TAB", whereas `DeleteTab` only "Deletes an item from the taskbar" ([Extended Window Styles](https://learn.microsoft.com/en-us/windows/win32/winmsg/extended-window-styles), [DeleteTab](https://learn.microsoft.com/en-us/windows/win32/api/shobjidl_core/nf-shobjidl_core-itaskbarlist-deletetab)). Tauri declined to switch to `WS_EX_TOOLWINDOW` because it "behaves very different than normal windows" ([tauri#10422 comment](https://github.com/tauri-apps/tauri/issues/10422)). To hide notes from Alt+Tab, set `WS_EX_TOOLWINDOW` yourself through `window.hwnd()` + `SetWindowLongPtrW(GWL_EXSTYLE, …)` + `SetWindowPos(SWP_FRAMECHANGED|…)`, as [zebar does](https://github.com/glzr-io/zebar/blob/d6961030875ad175b2aa0747e04e8db3acb61b47/packages/desktop/src/util/window_ext.rs#L39). Whether to hide notes from Alt+Tab is a product decision. Confidence: high for the behaviour, medium for side effects of `WS_EX_TOOLWINDOW` on a Tauri window (untested).
- `skipTaskbar` is reported as intermittently not working on Windows ([tauri#10422](https://github.com/tauri-apps/tauri/issues/10422), open, "needs more info"). The reporter fell back to `WS_EX_TOOLWINDOW`.
- Fixed: deadlock when Explorer restarts (also after sleep/re-login) with `skipTaskbar` windows, because a mutex was held across the COM call (tao 0.36.0, [PR #1264](https://github.com/tauri-apps/tao/pull/1264), [tao#1263](https://github.com/tauri-apps/tao/issues/1263)).
- With every note off the taskbar, the app needs another entry point: a tray icon or a global shortcut. Otherwise users can't reach hidden notes. Product inference.
- `WS_EX_NOACTIVATE` (Tauri `focusable: false`) also keeps a window off the taskbar, but it "does not become the foreground window when the user clicks it". That's wrong for editable notes.

## 6. Other things that commonly break widget-style Tauri apps on Windows

- **Window creation deadlock.** `WebviewWindowBuilder::build` "deadlocks when used in a synchronous command or event handlers" on Windows. "You should use `async` commands and separate threads when creating windows" (doc comment in `crates/tauri/src/webview/webview_window.rs`). Make the "new note" command `async`. Confidence: high.
- **Shutdown and data loss.** Since tao 0.37.0, on `WM_ENDSESSION` (shutdown, or Restart Manager such as installers/updates) tao calls `loop_destroyed()` and then `std::process::exit(0)` ([tao PR #1157](https://github.com/tauri-apps/tao/pull/1157)). Async JS save-on-close handlers won't run. **Persist note text and geometry eagerly (debounced, on change)**, and treat any exit-time flush as Rust-side and synchronous. Confidence: high for the behaviour (source), medium for the exact events Tauri emits first.
- **Restoring geometry.** `tauri-plugin-window-state` saves and restores `DECORATIONS`, `VISIBLE`, `MAXIMIZED` and more by default (`StateFlags`). A stale state file has re-enabled decorations on an undecorated window ([plugins-workspace#2203](https://github.com/tauri-apps/plugins-workspace/issues/2203)). It also has several open drift and position bugs ([#377](https://github.com/tauri-apps/plugins-workspace/issues/377), [#1988](https://github.com/tauri-apps/plugins-workspace/issues/1988), [#1282](https://github.com/tauri-apps/plugins-workspace/issues/1282), "remember monitor" still open). Since notes store their own geometry anyway, store it in our model and clamp it to the current monitors on restore. Multi-DPI positioning was fixed in tao 0.37.3 ([PR #1397](https://github.com/tauri-apps/tao/pull/1397)). Use physical coordinates plus the monitor, or retest logical ones across scale factors. Confidence: medium.
- **Virtual desktops.** `visibleOnAllWorkspaces` is "Unsupported" on Windows (`config.rs`). Notes stay on the virtual desktop where they were created.
- **Click-through.** `setIgnoreCursorEvents` toggling on transparent topmost windows has an open black-render race on Win10 ([tauri#15947](https://github.com/tauri-apps/tauri/issues/15947)).
- **HTML5 drag and drop** inside a note (for example dragging text or images) needs `dragDropEnabled: false` on Windows, "since we replace the drag drop handler of WebView2" (`config.rs`).
- **Accessibility.** 2.12.6 fixed screen-reader hit tests being blocked by the resize helper on frameless windows with shadows ([PR #16439](https://github.com/tauri-apps/tauri/pull/16439)).
- **Many windows.** Each note is its own top-level window plus a WebView2 controller. I found no primary-source figure for per-window memory. Measure it early with ~20 notes open. Unverified.

## Open questions to settle by experiment

1. Does a click on an always-on-bottom note visibly flicker (raised, then lowered)?
2. With `shadow:false`, how wide is the inside resize strip at 100/150/200% scale? It is `SM_CXFRAME` for the DPI. Does it eat into the CSS inset?
3. Does `WS_EX_TOOLWINDOW` set on a note break focus, Alt+Tab-to-main, or the `TaskbarCreated` re-apply in tao?
4. Does `noRedirectionBitmap` interact badly with `alwaysOnBottom` or with hiding and showing notes?
5. Memory per note window.

### Answered in chunk 3 (2026-11-27, Windows 11, tauri 2.12.7)

1. Clicking a desktop note focuses it without it coming in front of other apps; no flicker was noticed.
2. With the 8px transparent margin, the resize strip doesn't eat into the paper.
3. `WS_EX_TOOLWINDOW` keeps notes out of Alt+Tab and the taskbar with no focus problems seen. Explorer restarts weren't tested.
4. `noRedirectionBitmap` showed no white flash, and switching layers back and forth worked.
5. Answered by the RAM spike (docs/wayfinder/tickets/webview-ram-spike.md).

Also seen: a note pinned on top **survives Win+D**; only desktop notes are hidden by it. That matches the maintainer's observation in section 4, point 5.
