# Surviving Show Desktop (Win+D)

Research for the ticket `docs/wayfinder/tickets/research-show-desktop.md`. Researched 2026-11-27. The newest Windows releases at that date are 25H2 (build 26200) and 26H2; 24H2 Home/Pro reached end of updates on 2026-10-13 ([Microsoft release health](https://learn.microsoft.com/en-us/windows/release-health/status-windows-11-24h2)).

## Summary

- Show Desktop does two things: it minimizes every window that can be minimized, then raises the desktop window to the top of the z-order. Topmost windows stay above the raised desktop. A window survives only if it is **both** non-minimizable **and** above the raised desktop.
- Microsoft provides no API, flag or documented mechanism for "survive Show Desktop". Rainmeter's maintainer says so directly. Every working approach relies on undocumented Explorer window layout found with Spy++.
- That layout changed in Windows 11 24H2 (the desktop icons moved from a top-level `WorkerW` into `Progman`). Rainmeter skins were hidden by Win+D on 24H2 from the first reports in June 2024 until a fix shipped in April 2025. Microsoft put an upgrade block on wallpaper apps for 24H2 over the same change.
- The approach that fits an interactive note is Rainmeter's: keep the note a normal top-level window, detect the "desktop raised" state, and briefly make the note topmost. Reparenting into `WorkerW`/`Progman` is built for wallpapers. Under the icons it gets no input, and it brings cross-process input-queue, DPI and lifetime problems that a note you type into can't tolerate.
- Recommendation: **later**, not Phase 1 (see the end).

## 1. What Win+D does

**Mechanism.** Raymond Chen (Microsoft) describes Show Desktop as Minimize All plus one more step. It minimizes the windows that have a Minimize command, then raises the desktop above the other windows. Topmost windows still cover the raised desktop. ([Old New Thing, 2004-05-27, "What is the difference between Minimize All and Show Desktop?"](https://devblogs.microsoft.com/oldnewthing/20040527-00/?p=39153)). A 2024 post confirms the same behaviour on current Windows. Win+D "minimizes all windows that can be minimized" and then brings the desktop to the front. A window without `WS_MINIMIZEBOX` is not minimized (`IsIconic` stays FALSE). It is only covered by the raised desktop. ([Old New Thing, 2024-10-21, "Why does adding WS_MINIMIZEBOX change how my window behaves when the user presses Win+D?"](https://devblogs.microsoft.com/oldnewthing/20241021-00/?p=110393))

**Topmost windows.** Always-on-top alone does not save a window, because a topmost window with a minimize box is still minimized. A Tauri maintainer tested this on build 26100. `minimizable(false)` together with `always_on_top(true)` survives Show Desktop. Either one alone does not. ([tauri-apps/tauri#14461](https://github.com/tauri-apps/tauri/issues/14461), comment by Legend-Master, 2025-11-27). The same issue shows that `alwaysOnBottom: true` + `minimizable: false` (the "on desktop" note mode today) **is hidden**: it is not minimized, but the raised desktop covers it. A Microsoft Q&A answer says the same in looser terms: windows are hidden unless the app uses an always-on-top or overlay mode ([Microsoft Q&A](https://learn.microsoft.com/en-us/answers/a/12460175)).

**Bottom-most windows** (`alwaysOnBottom`, which tao implements by forcing `hwndInsertAfter = HWND_BOTTOM` in `WM_WINDOWPOSCHANGING`, see [tao `event_loop.rs`](https://github.com/tauri-apps/tao/blob/dev/src/platform_impl/windows/event_loop.rs)) get no special treatment. They are minimized if minimizable and covered if not.

**Restoring.** Pressing Win+D again or clicking the corner again reverses the state ([Old New Thing, 2004-05-28](https://devblogs.microsoft.com/oldnewthing/20040528-00/?p=39123)). Activating any other window also ends it.

**Related tao bug (fixed).** Win+D minimizes a window without sending `WM_SYSCOMMAND`/`SC_MINIMIZE`, so tao's cached `MINIMIZED` flag went stale. The next style change then stripped `WS_MINIMIZE`, leaving a 160x28 ghost window at (-32000, -32000). Reported as [tao#1318](https://github.com/tauri-apps/tao/issues/1318) and fixed by [tao PR #1419](https://github.com/tauri-apps/tao/pull/1419) ("sync minimized state on WM_SIZE"), merged 2026-11-25, two days before this research, so it may not be in a released Tauri yet. Make sure the Tauri version we ship includes that tao fix, whatever we decide here. Notes that hide and show themselves would hit the bug otherwise.

Confidence: **high** for the minimize-then-raise model (Microsoft-authored, consistent with the Tauri test). **Medium** that "topmost + non-minimizable survives" holds on every current build (one maintainer's test on 26100, plus Chen's 2004 statement).

## 2. Techniques

### A. Detect the raised desktop and make notes topmost (Rainmeter)

**How it works.** Rainmeter's maintainer, asked how skins survive Win+D: "there is no magical flag or winapi function that achieves this". Rainmeter hooks `EVENT_SYSTEM_FOREGROUND`. When the desktop takes the foreground, it checks whether the desktop is actually raised. If it is, it moves skins above the desktop window, and it polls on a timer to catch the exit. This code dates from 2011 and was "found by trial and error (and spy++)". ([rainmeter/rainmeter#339](https://github.com/rainmeter/rainmeter/issues/339), brianferguson, 2023-03-20)

From the source ([`Library/System.cpp`](https://github.com/rainmeter/rainmeter/blob/master/Library/System.cpp), [`Library/Skin.cpp`](https://github.com/rainmeter/rainmeter/blob/master/Library/Skin.cpp)):

- Skins are ordinary top-level windows: `CreateWindowEx(WS_EX_LAYERED | WS_EX_TOOLWINDOW, ..., WS_POPUP, ...)` with no parent or owner, and no `SetParent` anywhere. They also set `DWMWA_EXCLUDED_FROM_PEEK` so Aero Peek doesn't hide them.
- A hidden `RainmeterSystem` window is pinned to `HWND_BOTTOM`. `CheckDesktopState` finds the window that hosts `SHELLDLL_DefView` (the icon view). If the bottom-pinned helper sits directly after that host in z-order, the desktop has been raised, which means Show Desktop is active.
- While Show Desktop is active, a second helper window is made `HWND_TOPMOST` and placed just above the raised desktop, below the other topmost windows. "On desktop" skins are inserted after it. When the state ends, they go back to `HWND_BOTTOM`.
- Timers: the state is polled every 250 ms normally and every 100 ms while Show Desktop is active. The foreground hook retries up to 5 times with `Sleep(2)` because `SHELLDLL_DefView` appears a few ms late.
- Finding the icon host is the build-specific part. On 24H2+ it is `Progman` itself. On older builds it is the visible `WorkerW` in Explorer's process that contains `SHELLDLL_DefView`. Rainmeter picks the path by checking whether user32 exports `GetCurrentMonitorTopologyId`, which its comment says is "present only on Windows 11 build 10.0.26100.2454". In other words, it detects the Explorer layout through an unrelated API export.

**Side effects.**

- Input, focus and typing: unaffected. The note stays a normal top-level window in our process, so the keyboard works as usual.
- DPI and transparency: unaffected, since nothing about the window changes except z-order.
- WebView2: unaffected.
- Z-order glitches: the maintainer says skins occasionally get "out of order" and need a click (#339).
- Cost: one WinEvent hook and a light timer.
- Conflict with tao: `alwaysOnBottom` rewrites every z-order change to `HWND_BOTTOM`, so it has to be switched off while the desktop is raised and back on afterwards. The windows also need `minimizable(false)`, or Win+D minimizes them before any of this runs.

Confidence: **high** that this is how Rainmeter does it (source plus maintainer). **Medium** that we can port it cleanly to Tauri (not prototyped).

### B. Reparent into the desktop (`WorkerW` / `Progman`, the 0x052C trick)

**How it works.**

1. Send the undocumented message `0x052C` to `Progman`. Explorer then creates a `WorkerW` behind the icons (the "raised desktop" layout).
2. Find the target window. Before 24H2 it is the top-level `WorkerW` that comes right after the `WorkerW` holding `SHELLDLL_DefView`. On 24H2+ it is a `WorkerW` child of `Progman`.
3. Change the window from `WS_POPUP` to `WS_CHILD` and call `SetParent`.

Lively sends `0x052C` with `wParam = 0xD, lParam = 1` and handles both layouts ([Lively `WinDesktopCore.cs`, `SetupDesktopLayer`](https://github.com/lively-community/lively/blob/main/src/Lively/Lively/Core/WinDesktopCore.cs)). Lively's source also carries Microsoft's explanation of the 24H2 change, quoted in a comment. `Progman` is now created with `WS_EX_NOREDIRECTIONBITMAP` and the DefView child is layered. Apps that force the raised desktop "will now need to create its own WS_EX_LAYERED child HWND that is z-ordered under the DefView window but above the WorkerW", ideally with `SetLayeredWindowAttributes(alpha=0xFF)`. Third-party write-ups show the same requirement: without `WS_EX_LAYERED` the child is not drawn on 24H2 ([dev.to write-up](https://dev.to/abdelhamid_qaiss_16bb6fd9/how-i-put-a-video-wallpaper-behind-the-windows-11-desktop-icons-and-what-changed-in-24h2-56j0), [C0uki/beautiful-wallpaper#83](https://github.com/C0uki/beautiful-wallpaper/pull/83)).

Because the window becomes part of the desktop, Show Desktop raises it along with the desktop. That is why wallpapers survive Win+D.

**Side effects for an interactive note.**

- **No input under the icons.** That is where both the technique and Microsoft's guidance put the window. The icon layer sits above it and takes the mouse. Lively works around this by capturing raw input and forwarding synthetic messages (`RawInputMsgWindow`, `InputForward` setting, `InputUtil.ForwardMessageKeyboard`). `tauri-plugin-desktop-underlay` doesn't attempt it: its FAQ says the window cannot receive mouse or keyboard events ([FAQ](https://docs.rs/crate/tauri-plugin-desktop-underlay/0.2.0/source/FAQ.md)). Typing into a note through forwarded synthetic keystrokes would break IME, selection and shortcuts. _High confidence._
- **Above the icons** (a child of `Progman` z-ordered above `SHELLDLL_DefView`): Microsoft's note doesn't cover this placement, and no project I found does it. _Unknown, would need a spike._
- **Cross-process input queues.** A cross-process parent/child relationship attaches the threads' input queues, transitively. Chen: technically legal, but "the consequences can be very difficult to manage", and grafting a window into a process that does not expect it breaks things ([Old New Thing, 2013-04-12](https://devblogs.microsoft.com/oldnewthing/20130412-00/?p=4683)). WebView2 already hosts a cross-process child HWND inside our window ([WebView2Feedback#2707](https://github.com/MicrosoftEdge/WebView2Feedback/issues/2707)). The tree would become Explorer → our window → msedgewebview2, three processes on one input queue, so a hang in any of them stalls the others. _High confidence on the mechanism. The practical severity is untested._
- **Focus.** Only top-level windows are activated. Clicking a child activates its top-level parent ([Window Features](https://learn.microsoft.com/en-us/windows/win32/winmsg/window-features)). The active window would be Explorer's `Progman`, not our note. Tauri focus and blur events, and anything keyed off the note being the active window, become unreliable. _Medium confidence (documented rule, not tested with tao)._
- **Lifetime.** Destroying a window destroys its descendants ([Window Features](https://learn.microsoft.com/en-us/windows/win32/winmsg/window-features)). When Explorer restarts (crash, update, user restart), every reparented note window is destroyed out from under Tauri. Lively watches for `EVENT_OBJECT_DESTROY` on the `WorkerW` and rebuilds the wallpaper. Notes would need the same recovery, including unsaved text. _High confidence._
- **DPI.** `SetParent` across processes with different DPI awareness forces a reset of the child's process ([SetParent docs](https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-setparent)). Explorer and tao are both per-monitor v2, so that case should not apply. However, in a PMv2 tree, DPI changes are driven by the top-level window and passed down with `WM_DPICHANGED_BEFOREPARENT`/`AFTERPARENT` ([docs](https://learn.microsoft.com/en-us/windows/win32/hidpi/wm-dpichanged-afterparent)). The top-level window here would be `Progman`, which spans every monitor. A note on a monitor with a different scale factor would likely not get its own DPI, and tao's DPI handling listens for `WM_DPICHANGED` on top-level windows. _Medium confidence (inference from the docs, not tested)._
- **Transparency and rendering.** On 24H2+ the child has to be `WS_EX_LAYERED` with alpha 255. A Lively contributor reported that WebView2 (and mpv, VLC, CEF) render fine in that layout; only the WMF player broke ([lively#2074](https://github.com/lively-community/lively/issues/2074)). Per-pixel transparent corners or shadows on top of that are untested. _Medium._
- **tao overwrites styles.** tao's `WindowFlags::apply_diff` writes `GWL_STYLE` and `GWL_EXSTYLE` wholesale from its own flags on any flag change ([`window_state.rs`](https://github.com/tauri-apps/tao/blob/dev/src/platform_impl/windows/window_state.rs)). A hand-set `WS_CHILD` or `WS_EX_LAYERED` is lost the next time Tauri changes resizable, always-on-top, focusable and so on. tao can create a child window (`with_parent_window` sets `WS_CHILD`), but Tauri's `WebviewWindowBuilder::parent()` only sets an **owner** on Windows ([docs.rs](https://docs.rs/tauri/latest/tauri/webview/struct.WebviewWindowBuilder.html)). Post-creation `SetParent` would therefore fight tao. _High confidence (read from source)._

### C. Owner-window trick

**How it works.** Set the note's owner (`GWLP_HWNDPARENT`, or the builder's owner) to a desktop window. An owned window is always above its owner, so when Show Desktop raises the desktop, owned windows should rise with it. If the handle passed is a child (for example `SysListView32`), Windows assigns ownership to its top-level ancestor ([Window Features](https://learn.microsoft.com/en-us/windows/win32/winmsg/window-features)). On 24H2+ that ancestor is `Progman`. On older builds it is the `WorkerW` that hosts the icons, a window Explorer recreates.

**Evidence.** Weak. It is a recurring Stack Overflow suggestion. I could not find a primary source or a maintained project that ships it on current Windows 11. A Rainmeter issue author tried `SetParent` to `Progman`, the desktop window and the shell window "all to no avail" (#339). That was parenting, not ownership.

**Side effects.**

- Cross-process input-queue attachment, the same as B (Chen 2013 covers owner/owned too).
- An owned window is destroyed when its owner is destroyed, so an Explorer restart kills the notes.
- An owned window is hidden when its owner is minimized.
- Input and focus stay mostly normal, because the note is still top-level.

_Low confidence that it works on 24H2+. Not recommended without a spike._

### D. Intercept or undo

- **Re-show after the fact.** Watch for minimize or occlusion and call `ShowWindow(SW_SHOWNOACTIVATE)`. Re-showing a minimizable window would undo the user's Show Desktop. With non-minimizable windows there is nothing to re-show, because they are only covered, so this reduces to technique A.
- **Keyboard hook on Win+D.** A low-level keyboard hook misses the taskbar corner button and fires on every keystroke system-wide. Not worth it.

## 3. Fragility across builds and how other apps fare

- **24H2 broke the layout.** Before 24H2, `SHELLDLL_DefView` lived in a top-level `WorkerW`, a sibling of `Progman`. From 24H2 on it lives inside `Progman` (Spy++ dumps in Rainmeter's `System.cpp` and Lively's `WinDesktopCore.cs`). Lively's tracker shows the change already in 26xxx Insider builds in January 2024 ([lively#2074](https://github.com/lively-community/lively/issues/2074)).
- **Microsoft's upgrade block.** Microsoft held back 24H2 upgrades on PCs with wallpaper apps. The listed symptoms included "icons disappearing from the desktop" and "loss of desktop preview functionality". It began lifting the hold around 2025-04-14 as apps updated ([The Register, 2025-04-14](https://www.theregister.com/2025/04/14/windows_11_24h2_hold/), quoting release health; the entry has since rolled off the live page).
- **Rainmeter on 24H2.** Skins were hidden by Win+D on 24H2 from the first report (2024-06-09) until 4.5.22 (2025-04-11), about ten months. 23H2 was not affected. A maintainer said Microsoft had acknowledged an issue with wallpaper customization apps and that other widget-style software was also hit. The fix ([PR #413](https://github.com/rainmeter/rainmeter/pull/413)) adds 52 lines to `System.cpp`, applied only to recent builds. Later reports: Win+D still hides skins under Sandboxie ([#377](https://github.com/rainmeter/rainmeter/issues/377)). Duplicate [#398](https://github.com/rainmeter/rainmeter/issues/398) (2025-03).
- **Lively on 25H2 (26200).** Open reports as of November 2026:
  - "Failed to set wallpaper as child of WorkerW" (HRESULT 1400) on 26200.9711 ([lively#3339](https://github.com/lively-community/lively/issues/3339), 2026-11-12).
  - The wallpaper randomly jumping above the icons ([lively#3193](https://github.com/lively-community/lively/issues/3193), 2026-05).
  - Conflicts with other shell mods (360 Safe Guard, Windhawk). The maintainer's stance: "Lively does not officially support insider builds since its subject to change too frequently".
- **8GadgetPack** gadgets also disappeared on 24H2 until an update ([#377](https://github.com/rainmeter/rainmeter/issues/377) comment).
- **Microsoft Sticky Notes** doesn't attempt any of this. Microsoft's support page: "You can't currently have Sticky Notes stay on top of other applications" ([support](https://support.microsoft.com/en-us/windows/apps/stickynotes/where-did-my-sticky-notes-go)). Users asking for notes that survive Show Desktop get third-party workarounds only ([Tech Community thread, 2026](https://techcommunity.microsoft.com/discussions/windows11/in-windows-11-why-doesn%E2%80%99t-pinning-a-sticky-note-to-a-specific-desktop-minimize-i/4504125)). So surviving Win+D would set Stucky Notes apart from the built-in app, but users don't expect it.
- **After 24H2.** I found no report of a further layout change in 25H2, 26H1 or 26H2. The Lively issues above suggest the 24H2 layout still holds but stays sensitive to other shell mods. Insider builds (this machine is 26300) are not supported even by Lively.

Overall: the window layout is undocumented, Microsoft changed it once in the last two years without notice to third parties, and the most careful project (Rainmeter) needed about ten months to adapt. Expect another break at some point. Technique A breaks less badly than B: if detection fails, the note is simply hidden like any other window. When B breaks, you get invisible windows, windows destroyed with Explorer, or windows drawn over the icons.

## 4. Doing it from Tauri 2

- **HWND.** `WebviewWindow::hwnd()` / `Window::hwnd()` returns `tauri::Result<windows::Win32::Foundation::HWND>` on Windows ([source, `crates/tauri/src/window/mod.rs`](https://github.com/tauri-apps/tauri/blob/dev/crates/tauri/src/window/mod.rs)). Tauri 2.12.7 and tao 0.38 depend on `windows` 0.62. Use the same major version so the `HWND` type matches, or pass the raw pointer (`hwnd.0`).
- **Builder options that matter.** `minimizable(false)` (drops `WS_MINIMIZEBOX`; without it Win+D minimizes the note), `always_on_bottom`, `always_on_top`, `skip_taskbar`, `focused(false)` at creation (otherwise `always_on_bottom` doesn't take effect initially, [tauri#9597](https://github.com/tauri-apps/tauri/issues/9597)).
- **`windows` crate calls for technique A** (features `Win32_Foundation`, `Win32_UI_WindowsAndMessaging`, `Win32_UI_Accessibility`, `Win32_Graphics_Dwm`):
  - `SetWinEventHook(EVENT_SYSTEM_FOREGROUND, EVENT_SYSTEM_FOREGROUND, None, cb, 0, 0, WINEVENT_OUTOFCONTEXT | WINEVENT_SKIPOWNPROCESS)`. It has to be installed on a thread with a message loop (the tao main thread, via `run_on_main_thread`).
  - `GetShellWindow`, `GetClassNameW`, `FindWindowExW(host, None, "SHELLDLL_DefView", None)` and `EnumWindows` + `GetWindowThreadProcessId` to find the icon host (`Progman` on 24H2+, or the Explorer `WorkerW` holding DefView).
  - `GetWindow(GW_HWNDNEXT / GW_HWNDPREV)` and `IsWindowVisible` to check whether the host is above our windows.
  - `SetWindowPos(..., SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE)` or the Tauri setters `set_always_on_bottom(false)` + `set_always_on_top(true)` on entry, reversed on exit. Prefer the Tauri setters so tao's cached flags stay in sync with the real window.
  - `DwmSetWindowAttribute(DWMWA_EXCLUDED_FROM_PEEK)` if notes should also stay visible during Aero Peek.
  - A 100–250 ms timer (Rust thread or `SetTimer`) to catch the exit from Show Desktop.
- **Calls for technique B, for completeness:** `FindWindowW("Progman")`, `SendMessageTimeoutW(progman, 0x052C, WPARAM(0xD), LPARAM(1), SMTO_NORMAL, 1000, ...)`, `EnumWindows` / `FindWindowExW` for the `WorkerW`, `SetWindowLongPtrW(GWL_STYLE, (style & !WS_POPUP) | WS_CHILD)`, `SetWindowLongPtrW(GWL_EXSTYLE, ex | WS_EX_LAYERED)`, `SetLayeredWindowAttributes(hwnd, 0, 255, LWA_ALPHA)`, `SetParent`, `SetWindowPos(hwnd, shell_defview, ...)`, plus `ICoreWebView2Controller::NotifyParentWindowPositionChanged` after moves ([docs](https://learn.microsoft.com/en-us/microsoft-edge/webview2/reference/win32/icorewebview2controller)).
- **Existing Tauri plugins** for B: [tauri-plugin-wallpaper](https://github.com/meslzy/tauri-plugin-wallpaper) (WorkerW attach, wallpaper use), `tauri-plugin-widgets` (optional `workerw` feature, `attach_to_workerw`; its docs say runtime testing needs an interactive desktop) and `tauri-plugin-desktop-underlay` (no input, by its own FAQ). All of them target non-interactive wallpapers. None addresses Win+D survival for an interactive window.
- **Tauri's position.** The maintainers declined desktop-underlay in core and called it a niche feature better suited to a plugin ([tauri#4261](https://github.com/tauri-apps/tauri/issues/4261)). The Show Desktop question is still open in [tauri#14024](https://github.com/tauri-apps/tauri/issues/14024) and [#14461](https://github.com/tauri-apps/tauri/issues/14461) with no plan. Expect no upstream help.
- **Known problems with reparenting a Tauri/WebView2 window:** tao rewrites styles (section 2B), Tauri exposes only owner (not child) parenting, input queues spread across three processes, and the window is destroyed on Explorer restart. I found no Tauri or tao issue reporting a successful interactive reparent.

## Recommendation

**Later**, not Phase 1. Never via WorkerW reparenting for interactive notes.

- Phase 1: ship "on desktop" as `alwaysOnBottom` and accept that Win+D hides notes, the same as Microsoft Sticky Notes. Do set `minimizable(false)` on desktop notes. Win+D then only covers them and never minimizes them, which also sidesteps the tao minimized-state bug class. Pick a Tauri release that includes tao PR #1419.
- Later (post-Phase 1, behind a setting, enabled by default only after testing on 25H2/26H2): port Rainmeter's technique A. It is roughly a WinEvent hook, an icon-host finder with two layout branches, a z-order check and a timer, and it leaves input, focus, DPI and WebView2 alone. Budget for it to break on a future Windows release, and make the failure mode "hidden like any other window".
- Never: `SetParent` into `WorkerW`/`Progman`, or the owner trick, for notes people type into.

Before scheduling the "later" work, prototype technique A in a bare Tauri window on 25H2 and 26H2. Check Win+D, the corner button, clicking into a note while the desktop is raised, multi-monitor setups, and an Explorer restart.

## Spike outcome (chunk 10, 2026-11-29)

Technique A works on Windows 11 build 26300 (the author's PC), and shipped in 1.0 as src-tauri/src/show_desktop.rs.

- **Not minimisable:** `minimizable(false)` on every note window. Pinned notes then survive Win+D on their own, as tauri#14461 found. tao 0.37.3 does not have PR #1419 yet; with no minimise box, notes never reach that bug.
- **Detection:** a hidden `Static` helper window, re-pinned to `HWND_BOTTOM` on every tick. The desktop counts as raised when the icon host (`Progman` holding `SHELLDLL_DefView`, or that `WorkerW` on older builds) is above the helper. The idle check runs every 250 ms. A `EVENT_SYSTEM_FOREGROUND` hook wakes the thread (it waits in `MsgWaitForMultipleObjects`) and starts checks every 10 ms for 150 ms, which cut the blank moment after Win+D to a frame or two.
- **Lifting:** desktop notes go on top (Tauri's setters, so tao's flags stay in step) while the desktop is raised, and back to the bottom after. Rust tracks which notes are desktop notes from `set_note_layer`.
- **Bug found in the spike:** the note you had just used sank on Win+D. Win+D took its focus, and its blur handler asked to sink it right after the lift. Fixed by ignoring `set_note_raised` while the desktop is raised.
- **Bug found after 1.0 (fixed in 1.0.1):** with two or more desktop notes, use one, press Win+D, press Win+D again to bring the windows back, switch to another app, then press Win+D: the note you'd used stayed under the desktop until you opened an app. Undoing Show Desktop restores Windows' saved stacking order, and that moves the note out of the "on top" band without telling tao. tao still remembered it as on top, so the next lift skipped it as already done. Fixed two ways: `place` clears each flag before setting it, so tao always applies it, and while the desktop is raised the watcher checks every desktop note's real `WS_EX_TOPMOST` each tick and lifts any that lost it (logged as a warning). On the test build the check fired four times in one session, so Windows does keep moving notes; the check is what holds them up. `scripts/win-d-probe.ps1` logs every note window's state every 15 ms; run it, then repeat the sequence above.
- **A setting**, "Keep notes on screen with Win+D" in Settings → General, on by default.
- **Not yet tried:** the Show Desktop corner of the taskbar, Aero Peek, several monitors, and restarting Explorer while the app runs.
