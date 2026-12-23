# Shared helpers: process tree of a root PID (recursive via ParentProcessId).
function Get-TreePids([int]$RootPid) {
    $all = Get-CimInstance Win32_Process | Select-Object ProcessId, ParentProcessId, CreationDate
    $born = @{}; foreach ($c in $all) { $born[[int]$c.ProcessId] = $c.CreationDate }
    $ids = [System.Collections.Generic.List[int]]::new()
    $ids.Add($RootPid)
    for ($i = 0; $i -lt $ids.Count; $i++) {
        foreach ($c in $all) {
            # Windows reuses PIDs: a process whose original parent died can name a PID that now belongs
            # to us. A real child is never older than its parent, so skip anything created before it.
            # (Without this check a run once swept up, and Stop-Tree then killed, an unrelated emulator.)
            if ($c.ParentProcessId -eq $ids[$i] -and -not $ids.Contains([int]$c.ProcessId) -and
                $c.CreationDate -ge $born[$ids[$i]]) { $ids.Add([int]$c.ProcessId) }
        }
    }
    $ids
}
function Get-TreeProcs([int]$RootPid) {
    Get-TreePids $RootPid | ForEach-Object { Get-Process -Id $_ -ErrorAction SilentlyContinue }
}
# Private working set (headline, what Task Manager shows as Memory) and summed working set (secondary:
# counts pages shared between processes once per process, so it overstates).
function Get-TreeMem([int]$RootPid) {
    $ids = @(Get-TreePids $RootPid)
    $priv = @{}
    Get-CimInstance Win32_PerfRawData_PerfProc_Process | ForEach-Object { $priv[[int]$_.IDProcess] = [double]$_.WorkingSetPrivate }
    $p = ($ids | ForEach-Object { $priv[$_] } | Measure-Object -Sum).Sum
    $w = (Get-TreeProcs $RootPid | Measure-Object WorkingSet64 -Sum).Sum
    # Per-process private MB, WebView2 children labelled by their --type (renderer, gpu-process, ...).
    $cim = @{}
    Get-CimInstance Win32_Process | ForEach-Object { $cim[[int]$_.ProcessId] = $_ }
    $parts = foreach ($id in $ids) {
        $c = $cim[$id]; if (-not $c) { continue }
        $label = $c.Name
        if ($c.Name -eq 'msedgewebview2.exe') {
            $label = if ($c.CommandLine -match '--type=(\S+)') { "webview:$($Matches[1])" } else { 'webview:browser' }
        }
        "{0}={1}" -f $label, [math]::Round($priv[$id] / 1MB, 1)
    }
    [pscustomobject]@{
        Breakdown = $parts -join ' '
        PrivateMB = [math]::Round($p / 1MB, 1)
        WorkingSetMB = [math]::Round($w / 1MB, 1)
        WebViewCount = @(Get-TreeProcs $RootPid | Where-Object ProcessName -eq 'msedgewebview2').Count
    }
}
function Stop-Tree([int]$RootPid) {
    # Collect first, then stop: killing the root first would orphan the children from the lookup.
    # Second guard against PID reuse: only stop the benchmarked exe and WebView2, never anything else.
    $root = (Get-Process -Id $RootPid -ErrorAction SilentlyContinue).ProcessName
    Get-TreeProcs $RootPid | Where-Object { $_.ProcessName -in @($root, 'msedgewebview2') } |
        Stop-Process -Force -ErrorAction SilentlyContinue
}
# Fail loudly if a WebView2 browser of either benchmarked app (or the exe itself) is already running.
# Never kills anything: those processes are not ours.
function Assert-NoLeftover([string]$Exe) {
    $profile = 'com\.thevino\.weatherforecast|\\Temp\\tmp\w+\\EBWebView'
    $left = @(Get-CimInstance Win32_Process | Where-Object {
        ($_.Name -eq 'msedgewebview2.exe' -and $_.CommandLine -match $profile) -or
        ($_.ExecutablePath -and $_.ExecutablePath -eq (Resolve-Path $Exe).Path)
    })
    if ($left) { throw "Leftover processes from an earlier run, stop them first: PIDs $(($left.ProcessId) -join ', ')" }
}
