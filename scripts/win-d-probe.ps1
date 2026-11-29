# Read-only: logs how Stucky Notes' note windows change during Win+D, every 15 ms:
# shown, minimised, on top, cloaked, and above or below the desktop icons.
# Run it, then reproduce. See docs/research/show-desktop.md for what to try.
param([int]$Seconds = 40, [string]$Out = "$env:TEMP\stucky-win-d-probe.log")
Add-Type @"
using System;
using System.Text;
using System.Runtime.InteropServices;
public static class P {
  [DllImport("user32.dll")] public static extern IntPtr GetTopWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern IntPtr GetWindow(IntPtr h, uint c);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] public static extern int GetWindowLongW(IntPtr h, int i);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetClassNameW(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowTextW(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern IntPtr FindWindowExW(IntPtr p, IntPtr a, string c, string t);
  [DllImport("dwmapi.dll")] public static extern int DwmGetWindowAttribute(IntPtr h, int a, out int v, int s);
  public static string Cls(IntPtr h) { var s = new StringBuilder(256); GetClassNameW(h, s, 256); return s.ToString(); }
  public static string Txt(IntPtr h) { var s = new StringBuilder(256); GetWindowTextW(h, s, 256); return s.ToString(); }
}
"@
$pids = @(Get-Process | Where-Object { $_.ProcessName -like 'stucky*' } | ForEach-Object Id)
if (-not $pids) { Write-Host "Stucky Notes isn't running." -ForegroundColor Red; exit 1 }
Write-Host "Watching for $Seconds s. Reproduce now (see docs/research/show-desktop.md)." -ForegroundColor Cyan
$log = [System.Collections.Generic.List[string]]::new()
$watch = [Diagnostics.Stopwatch]::StartNew()
$last = ''
while ($watch.Elapsed.TotalSeconds -lt $Seconds) {
  $i = 0; $notes = @(); $hostAt = -1
  $h = [P]::GetTopWindow([IntPtr]::Zero)
  while ($h -ne [IntPtr]::Zero) {
    $cls = [P]::Cls($h)
    if (($cls -eq 'Progman' -or $cls -eq 'WorkerW') -and [P]::FindWindowExW($h, [IntPtr]::Zero, 'SHELLDLL_DefView', $null) -ne [IntPtr]::Zero) { $hostAt = $i }
    $procId = 0; [void][P]::GetWindowThreadProcessId($h, [ref]$procId)
    if ($pids -contains $procId -and [P]::Txt($h) -eq 'Note') {
      $ex = [P]::GetWindowLongW($h, -20); $cloak = 0; [void][P]::DwmGetWindowAttribute($h, 14, [ref]$cloak, 4)
      $notes += [pscustomobject]@{ H = $h; At = $i; Vis = [P]::IsWindowVisible($h); Min = [P]::IsIconic($h); Top = [bool]($ex -band 8); Cloak = $cloak }
    }
    $i++; $h = [P]::GetWindow($h, 2)
  }
  $fg = [P]::GetForegroundWindow(); $fgName = [P]::Cls($fg); if ($fgName -eq 'Tauri Window' -or $fgName -like '*Tao*') { $fgName = "$fgName/$([P]::Txt($fg))" }
  $parts = $notes | ForEach-Object {
    $where = if ($hostAt -lt 0) { '?' } elseif ($_.At -lt $hostAt) { 'above' } else { 'BELOW' }
    "{0}:{1}{2}{3}{4} {5}" -f $_.H, ($(if ($_.Vis) {''} else {' HIDDEN'})), ($(if ($_.Min) {' MIN'} else {''})), ($(if ($_.Top) {' topmost'} else {''})), ($(if ($_.Cloak) {" cloaked=$($_.Cloak)"} else {''})), $where
  }
  $line = "fg=$fg($fgName) | " + ($parts -join ' | ')
  if ($line -ne $last) { $log.Add(('{0,6} ms  {1}' -f $watch.ElapsedMilliseconds, $line)); $last = $line }
  Start-Sleep -Milliseconds 15
}
$log | Set-Content -Encoding utf8 $Out
Write-Host "Done. Saved $($log.Count) changes to $Out" -ForegroundColor Green
