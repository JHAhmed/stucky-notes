# WebView2 memory with many Tauri 2 windows

Researched 2026-11-27 for Stucky Notes: every note is its own frameless, transparent Tauri window with its own webview, and a user may have 20-30 open. The budget target is about 400 MB total at 20 notes. The fallback is that only visible notes own a window.

Versions checked: tauri 2.12.7, tauri-runtime-wry 2.12.5 and wry 0.58.2 (`dev` branches cloned 2026-11-26). WebView2 measurements in the sources come from runtimes 156 and 157 on Windows 11.

Each claim has a confidence level: **High** means a primary source states it, or the source code shows it. **Medium** means real measurements by third parties, or an inference from primary sources. **Low** means unverified or extrapolated.

---

## 1. Process sharing between windows

### One browser process group per user data folder (High)

Microsoft's process model page says a "WebView2 process group" is one browser process, one or more renderer processes, and helpers such as the GPU and audio processes. The group belongs to one user data folder (UDF):

- "All processes in a WebView2 Runtime processes collection are tied to the browser process, which in turn is associated with a single user data folder."
- Several `CoreWebView2Environment` objects "configured the same way (including sharing the same user data folder)" share "the same associated collection of processes".
- If two environments use the same UDF with different options (the doc's example is a different `Language`), the second one "will fail to create `WebView2` objects".

Source: [Process model for WebView2 apps](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/process-model) (updated 2026-06-12).

A shared environment or UDF therefore means a shared browser process, and the GPU, network, storage and crashpad helpers hang off that browser process. A Microsoft engineer confirmed in [WebView2Feedback#1705](https://github.com/MicrosoftEdge/WebView2Feedback/issues/1705) that reusing one environment object or creating several identical ones should not change memory: "We don't expect using the same or different environment objects to impact memory usage in the WebView2 processes."

One Microsoft page contradicts this. The [performance best practices](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/performance) page (updated 2026-11-02) says "Each WebView2 control creates its own set of processes, such as browser, renderer, and GPU." The process-model page and the measurements below show that this holds only when controls use different UDFs or options. The same page also says "use one `CoreWebView2Environment` across all WebView2 controls in an app, ensuring consistent parameters for sharing."

### What Tauri does by default (High, from source)

- **wry creates a new environment object for every webview**, unless the caller passes one in (`WebViewBuilderExtWindows::with_environment`). See `create_environment` in `wry/src/webview2/mod.rs`. Every call uses the same UDF and the same options, so per the docs they all join one process group.
- **Tauri gives every webview the same UDF.** `tauri/src/manager/webview.rs` forces `data_directory` to `app_local_data_dir()` (`%LOCALAPPDATA%\<identifier>`) when none is set. `tauri-runtime-wry` keeps one `WebContext` per data directory.
- **The browser arguments must match across windows.** wry builds the arguments per webview. The default is `--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection`. wry adds `--autoplay-policy=...` when `autoplay` is on and `--proxy-server=...` when a proxy is set. Tauri's docs say "Webview instances with different browser arguments must also have different data directories". The config docs say the same for `browserExtensionsEnabled` and `scrollBarStyle` (`tauri-utils/src/config.rs`). If one note window sets `additionalBrowserArgs`, autoplay, proxy or scroll bar style differently from the others, it either fails to create or needs its own UDF. A separate UDF means a whole second process group.

So all Stucky Notes windows share **one browser process, one GPU process, and one set of utility processes**, as long as every window is built with identical WebView2 settings.

### Renderer processes: about one per window, even for the same origin (Medium-High)

- Microsoft's end-user FAQ says there is "typically one renderer process for each WebView2 control that's in the app, similar to how you have one renderer process per tab in a browser" ([WebView2 end-user FAQ](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/end-user-faq)).
- The process-model page says the renderer count depends on Site Isolation and on "the number of distinct disconnected origins". A different domain "will usually start a new renderer process". A renderer "can serve frames in multiple `CoreWebView2` instances" depending on site isolation. Sharing is allowed, but it is not the default.
- Chromium's own description ([Process Model and Site Isolation](https://chromium.googlesource.com/chromium/src/+/refs/heads/main/docs/process_model_and_site_isolation.md)) says that on desktop Chromium "sets a 'soft' process limit based on the memory available". Above that limit it "makes an attempt to start randomly reusing same-site processes". Below the limit, unrelated tabs of the same site get their own processes. Chromium also "often creates a spare RenderProcessHost with a live but unlocked renderer process".
- Measurements agree. In [agrynco/dirlume#172](https://github.com/agrynco/dirlume/issues/172) (2026-11-20, WebView2 157), two instances of the same app with a shared profile ran "1 browser group, 2 renderers". On Microsoft Q&A, a WinForms app that loads the same local HTML in many WebView2 controls gets a new renderer per form, at about 30 MB each ([Q&A 1187995](https://learn.microsoft.com/en-us/answers/questions/1187995/share-one-renderer-process-for-multiple-webview2-i), 2023). Nobody in that thread found a supported way to share.

All Tauri windows load the same origin (`http://tauri.localhost` on Windows), but that does not get them a shared renderer by default. **Plan for one renderer process per note window.**

---

## 2. Cost of each extra window

No source measures "N Tauri windows in one app" directly. The best data comes from three recent third-party Tauri/WebView2 measurements. All of them use private working set or USS, summed over the WebView2 process tree.

| Source                                                                                                                                         | Setup                                        | Fixed WebView2 cost                                              | Per webview (renderer)                                                                |
| ---------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| [dirlume#172](https://github.com/agrynco/dirlume/issues/172) (WebView2 157, Win11 26300, 3 runs each)                                          | Blank HTML page, no scripts                  | 76.5 MiB total: browser + GPU (24.7) + utilities + renderer      | Renderer **10.1 MiB**                                                                 |
| same                                                                                                                                           | Real UI (two file panels)                    | 135.3 MiB total                                                  | Renderer **~51-54 MiB**; GPU 41 MiB (the content added +16-17 MiB to the GPU process) |
| same                                                                                                                                           | 2nd instance, shared profile                 | 132.5 → 197.9 MiB                                                | **+65 MiB** for the second webview with the real UI (new renderer plus GPU growth)    |
| same                                                                                                                                           | 2nd instance, separate profile               | 132.4 → 273.5 MiB                                                | **+141 MiB**: a whole second process group                                            |
| [jenox645/Mellow#115](https://github.com/jenox645/Mellow/pull/115) (2026-11-23, USS)                                                           | Typical app page                             | Browser 31 + GPU 33 + network/storage/crashpad 13 MB ≈ **77 MB** | Renderer **36 MB**                                                                    |
| [Microsoft Q&A 1187995](https://learn.microsoft.com/en-us/answers/questions/1187995/share-one-renderer-process-for-multiple-webview2-i) (2023) | Same local HTML in many controls             | n/a                                                              | "about 30 MB" per renderer                                                            |
| [tauri#16618](https://github.com/tauri-apps/tauri/issues/16618) (2026-11-22, WebView2 156, Tauri 2.12.4)                                       | One hidden or visible window, 8-process tree | 72-75 MB private WS for the whole tree                           | n/a                                                                                   |

What this means (Medium):

- **Fixed cost** of the shared group (browser, GPU, network, storage, crashpad): about **65-80 MB** private working set, before any page content.
- **Each extra note window** adds one renderer. That is about **10 MB for an empty page** and **30-55 MB for a real UI page**. GPU process memory also rises with visible content. dirlume saw +16-17 MiB of GPU growth from one content-heavy page. How GPU memory scales with 20 small transparent windows has not been measured (Low).
- The Tauri host process is small: 4-6 MB in dirlume and Mellow.

**Budget check for 20 notes (Low, extrapolated):** 75 MB fixed + 20 × renderer + GPU growth + host. To stay under 400 MB, each note can cost at most about 15 MB including its share of GPU growth. That is close to the blank-page renderer (10 MiB). A Svelte note with an editor will probably land at 15-30 MB, which puts the total at **about 400-700 MB with 20 visible notes**. The target is reachable only if each note's renderer stays very lean, or if idle notes are trimmed (section 3).

How the number is measured matters a lot (section 4). Summed per-process working set counts the shared msedge DLLs once per process. Mellow's summed working set was about 540 MB where USS was about 191 MB.

---

## 3. Settings and patterns that reduce memory

### 3.1 Keep every window in one process group (High)

Do not set `dataDirectory` per window, and keep `additionalBrowserArgs`, `browserExtensionsEnabled`, `scrollBarStyle`, autoplay and proxy identical on every note window. If one window differs, it either fails to open or starts a second group: +141 MiB for one extra window in dirlume. Tauri profiles (`with_profile_name` in wry) isolate storage inside one environment "while sharing the runtime", but they should not be needed here.

### 3.2 Hiding a window is not the same as freeing it (High from source; Medium for the numbers)

From the Tauri and wry source, confirmed by [tauri#16618](https://github.com/tauri-apps/tauri/issues/16618):

- `WebviewWindow::hide()` only hides the top-level window (`WindowMessage::Hide` → tao `set_visible(false)`). It **never sets `ICoreWebView2Controller.IsVisible = false`**, so the page keeps rendering and running.
- `Webview::hide()` (reachable as `webview_window.as_ref().hide()`) goes through `WebviewMessage::Hide` → wry `set_visible(false)` → `controller.SetIsVisible(false)`. That stops rendering (CPU went to 0 % in #16618), but **memory did not drop** (it stayed at 72-75 MB).
- Tauri once synced `IsVisible` automatically on window show and hide. That change caused flicker and was reverted (tauri#9246 → #9465, April 2024).
- **Destroying the window** (`close()` / `destroy()`) calls `controller.Close()` in wry's `Drop`, which frees the renderer. Mellow closes its tray window for real after 10 minutes because that "frees WebView2 entirely". wry's DragDropController used to leak four `IDropTarget`s per closed webview; that was fixed ([wry#1931](https://github.com/tauri-apps/wry/issues/1931), closed).

So a hidden note window still costs its full renderer. **The fallback "only visible notes own a window" saves memory only if non-visible notes are destroyed, not hidden.** Recreating a window costs a new renderer start-up. That latency is not measured here, so prototype it.

### 3.3 `TrySuspend` for hidden notes (High from docs; Medium for the numbers)

[`ICoreWebView2_3::TrySuspend`](https://learn.microsoft.com/en-us/microsoft-edge/webview2/reference/win32/icorewebview2_3) is the WebView2 equivalent of a sleeping tab:

- It requires `IsVisible == false` first, otherwise it returns `ERROR_INVALID_STATE`.
- It "pauses WebView script timers and animations, minimizes CPU usage", and lets the OS reuse the renderer's memory.
- It is best effort, the webview resumes automatically when it becomes visible, and `Navigate` and similar calls also resume it.

Measured in [tauri#16618](https://github.com/tauri-apps/tauri/issues/16618): tree private WS stayed at about 72 MB for 15 s, then fell to **6.3 MB at about 30 s**. Private commit did **not** fall (142 MB), so the pages went to the page file rather than being freed. `Resume` brought it back to 29 MB.

Neither Tauri nor wry wraps `TrySuspend` (wry has no TrySuspend; Tauri issue #16618 asks for it). It is reachable today only through `with_webview` and a COM cast (section 3.5). It helps only with notes hidden for more than about 30 s.

### 3.4 `MemoryUsageTargetLevel = Low` for idle notes, even visible ones (High from docs; Medium for the numbers)

From [`ICoreWebView2_19::put_MemoryUsageTargetLevel`](https://learn.microsoft.com/en-us/microsoft-edge/webview2/reference/win32/icorewebview2_19) (available since runtime 1.0.1823.32):

- "Scripts will not be impacted and continue to run."
- "It is not necessary to set CoreWebView2Controller's IsVisible property to false when setting the property." This matters most for Stucky Notes, because notes on screen but not focused can also use it.
- It is best effort and returns before it completes. It "could potentially cause memory for some WebView browser processes to be swapped out to disk", and touching swapped-out memory costs performance. Nothing resets it to Normal automatically.
- "It is not advisable to mix" it with `TrySuspend`/`Resume`. Pick one approach per webview.

Microsoft's [performance guide](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/performance) recommends exactly this: set `Low` "on inactive WebViews" and `Normal` when they become active again.

Measured by [Mellow#115](https://github.com/jenox645/Mellow/pull/115): renderer **35 → 19-21 MB** after 20 s at Low (working set −60 MB), and showing the window again was no slower (0.06 s). Nobody has measured it on a visible but unfocused window (Low).

Tauri status: wry has `WebViewExtWindows::set_memory_usage_level` (since wry 0.35), but **Tauri does not expose it**. Tauri's Windows `PlatformWebview` exposes only `controller()` and `environment()` ([tauri#16618](https://github.com/tauri-apps/tauri/issues/16618)).

### 3.5 How to reach these APIs from Tauri today (High, from source)

`WebviewWindow::with_webview(|wv| { let core = wv.controller().CoreWebView2()?; core.cast::<ICoreWebView2_19>()?.SetMemoryUsageTargetLevel(...) })`. Cast to `ICoreWebView2_3` instead for `TrySuspend`/`Resume`. This needs an app dependency on `webview2-com` at the same version wry uses (0.39 today). Tauri's `with_webview` docs advise pinning Tauri's minor version when you use it. Two apps already do this in production code: [Mellow#115](https://github.com/jenox645/Mellow/pull/115) and [HeyyCzer/windows-dynamic-island#49](https://github.com/HeyyCzer/windows-dynamic-island/pull/49).

### 3.6 Browser arguments (Low-Medium; Microsoft says not for production)

Microsoft's [browser flags page](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/webview-features-flags) (updated 2026-10-13) warns: "Apps in production shouldn't use WebView2 browser flags, because these flags might be removed or altered at any time". wry's own defaults are already such flags. Setting `additionalBrowserArgs` **replaces** wry's defaults, so repeat `--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection` yourself. Flags only take effect when the browser process starts, so fully quit the app between tests.

| Flag                                                                         | Measured effect                                                                                                                                            | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--disable-features=SpareRendererForSitePerProcess`                          | Not measured in isolation                                                                                                                                  | Stops the warm spare renderer that Chromium keeps for the next navigation. Notes never navigate. Listed on Microsoft's flags page. Used by windows-dynamic-island#49.                                                                                                                                                                                                                                                                                                                                                                                                         |
| `--in-process-gpu`                                                           | **−15 MB** (Mellow#115)                                                                                                                                    | Runs the GPU process inside the browser process, so a GPU driver crash takes down all WebView2 content. Mellow did not ship it.                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `--disable-gpu`                                                              | −17 MB, but the renderer grew 36 → 41 MB and animations cost CPU (Mellow#115)                                                                              | Microsoft's performance guide: don't disable the GPU except for troubleshooting. Transparent windows may also depend on GPU composition (untested).                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `--renderer-process-limit=N`                                                 | No change in Mellow, which had only one renderer                                                                                                           | Chromium: "Overrides the default/calculated limit to the number of renderer processes" ([content_switches.cc](https://chromium.googlesource.com/chromium/src/+/refs/heads/main/content/public/common/content_switches.cc)). Because Chromium reuses same-site processes above the limit, a low N **might** pack all same-origin notes into a few renderers. That would be the biggest possible saving, but it is **unverified in WebView2 with multiple controls**. It also means one busy note stalls the others in its process, and one renderer crash takes them all down. |
| `--enable-features=msLowEndDeviceMode`, `--js-flags=--max-old-space-size=64` | Low-end mode: no change in Mellow#107/115. JS heap cap: no isolated number ([corral-desktop#198](https://github.com/Florious95/corral-desktop/issues/198)) | Do not rely on these.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |

### 3.7 Keep the page itself small (Medium for direction, Low for size of effect)

- Renderer memory is mostly page content: a blank page uses 10 MiB, a real UI 50 MiB (dirlume). Microsoft: "In most cases, any extra memory or CPU usage is due to how WebView2 is being used, not WebView2 itself" ([end-user FAQ](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/end-user-faq)).
- Microsoft's performance guide recommends a light initial payload, and warns that SPA frameworks load "a lot of code on startup". For Stucky Notes, the note route should load only the note UI. Lazy-load settings, pickers and any rich-text editor, as windows-dynamic-island#49 did with per-window code splitting. Every byte of JS is parsed and kept separately in every note's renderer. No source measures the MB saved per KB of bundle.
- GPU-heavy content raises GPU process memory: corral-desktop cut 67 MB of GPU commit by dropping a WebGL renderer. Avoid WebGL and canvas-heavy effects, and avoid large `backdrop-filter`/blur on 20 windows. The blur point is an inference.

### 3.8 Not a lever: sharing one environment object explicitly (High)

`with_environment` exists in wry, but Microsoft says identical environment objects share the same processes. It saves no memory on its own, and only matters for new-window requests.

---

## 4. Measuring total app RAM on Windows correctly

### What to count (High)

- **Count the host process plus every `msedgewebview2.exe` process in its tree.** The WebView2 browser process is launched by the host app. Renderer, GPU and utility processes are children of that browser process. dirlume summed "WebView2 processes descended from the tested host".
- **Use private working set** (perf counter `Working Set - Private`, which is Task Manager's "Memory" column) **or USS. Do not sum plain working set.** Plain working set counts the shared msedge DLLs once per process, and Mellow's sum was about 540 MB against 191 MB USS. Also record **private bytes / commit** (`PrivateUsage`, Task Manager "Commit size"), because suspend and Low pages memory out without freeing it. In #16618, commit stayed at 142 MB while private WS fell to 6 MB. Counter definitions: [Memory Performance Information](https://learn.microsoft.com/en-us/windows/win32/memory/memory-performance-information).
- **Sample for 20-30 s and repeat.** dirlume saw one-off spikes of 300+ MiB in the first 22 s, and suspend effects show up only after about 30 s.

### Task Manager caveats (High)

From the [WebView2 end-user FAQ](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/end-user-faq):

- The **Processes** tab groups WebView2 processes under the parent app. Recent Windows 11 builds list each WebView2 process; older ones show only the app name. Grouping "is sometimes incorrect if you sort by a column other than **Name**".
- The **Details** tab lists every `msedgewebview2.exe` together, not grouped by app, so other apps' WebView2 processes (Widgets, Teams, Outlook) mix in. Match PIDs instead.
- dirlume#172 saw a separate "WebView2 Manager" row (135 MB) next to the nested "WebView2: Dirlume" row (48.5 MB) and the host row (6 MB). Expand the group and check that you add the right rows.
- For per-process roles, use the WebView2 **Browser Task Manager** (`ICoreWebView2_6::OpenTaskManagerWindow`, which you can reach through `with_webview`, or Shift+Esc in a devtools-enabled webview). It shows "All processes that are associated with the browser process of your WebView2" with their purpose ([process model](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/process-model)). [Process Explorer](https://learn.microsoft.com/en-us/sysinternals/downloads/process-explorer) shows the tree.

### Measurement script (PowerShell, tree from the host PID)

```powershell
# Sum private working set and private bytes over the app's process tree.
param([string]$HostExe = 'stucky-notes.exe')
$all  = Get-CimInstance Win32_Process | Select-Object ProcessId, ParentProcessId, Name, CommandLine
$tree = [System.Collections.Generic.HashSet[int]]::new()
$q    = [System.Collections.Generic.Queue[int]]::new()
$all | Where-Object Name -eq $HostExe | ForEach-Object { [void]$tree.Add($_.ProcessId); $q.Enqueue($_.ProcessId) }
while ($q.Count) { $p = $q.Dequeue(); $all | Where-Object ParentProcessId -eq $p | ForEach-Object { if ($tree.Add($_.ProcessId)) { $q.Enqueue($_.ProcessId) } } }
$perf = Get-CimInstance Win32_PerfFormattedData_PerfProc_Process | Where-Object { $tree.Contains([int]$_.IDProcess) }
$perf | ForEach-Object {
  $cmd  = ($all | Where-Object ProcessId -eq $_.IDProcess).CommandLine
  $role = if ($cmd -match '--type=([\w-]+)') { $Matches[1] } elseif ($_.Name -like 'msedgewebview2*') { 'browser' } else { 'host' }
  [pscustomobject]@{ Pid = $_.IDProcess; Role = $role; PrivWS_MB = [math]::Round($_.WorkingSetPrivate / 1MB, 1); PrivBytes_MB = [math]::Round($_.PrivateBytes / 1MB, 1) }
} | Sort-Object PrivWS_MB -Descending | Format-Table
'{0:N1} MB private working set, {1:N1} MB private bytes, {2} processes' -f `
  (($perf | Measure-Object WorkingSetPrivate -Sum).Sum / 1MB), (($perf | Measure-Object PrivateBytes -Sum).Sum / 1MB), $perf.Count
```

Run it after 1, 5, 10 and 20 note windows, at about 30 s after the last one opens. The slope gives the real per-note cost and the intercept gives the fixed cost. Repeat with Low on unfocused notes and with `--renderer-process-limit` to test sections 3.4 and 3.6. The script is untested here: Rust and Tauri are not installed on this machine, so no Stucky Notes measurement was taken.

---

## 5. What this means for the plan

1. **The 400 MB / 20 notes target is at risk** (Medium). Fixed cost is about 75 MB, and each visible note probably costs 15-30 MB plus GPU growth, so 20 visible notes likely land at 400-700 MB. Run a measurement spike (1/5/10/20 windows with the real note page) before building on one window per note.
2. **The fallback alone does not fix the visible case.** It helps only if off-screen or collapsed notes are destroyed (`close()`), because hidden Tauri windows keep their renderer. If users keep 20 notes on screen, it saves nothing.
3. **The cheapest lever for visible notes** is `MemoryUsageTargetLevel = Low` on every note except the focused or recently edited ones. It is allowed while visible, and scripts keep running. It needs `with_webview` plus a `webview2-com` COM cast pinned to Tauri's version, and it may make the first keystroke after focus slower (swap-in). Test it.
4. **The biggest possible lever** is `--renderer-process-limit` packing same-origin notes into a few renderers. It is unverified, and Microsoft says flags are not for production. If it works, crash and jank isolation between notes is lost.
5. **If none of these reach the budget,** the remaining option is architectural. Render several notes in one transparent window or webview, for example one per monitor, so there is one renderer instead of N. That trades OS-level per-note windows (z-order, snapping, focus) for memory. It is outside this research, but it is the only option that removes the per-window renderer.
6. **Keep all note windows' WebView2 settings identical.** One differing `additionalBrowserArgs`, autoplay, proxy, extensions or scroll bar setting spawns a second process group (+~140 MB) or fails to create the window.
