# Shared helpers: process tree of a root PID (recursive via ParentProcessId).
function Get-TreePids([int]$RootPid) {
    $all = Get-CimInstance Win32_Process | Select-Object ProcessId, ParentProcessId
    $ids = [System.Collections.Generic.List[int]]::new()
    $ids.Add($RootPid)
    for ($i = 0; $i -lt $ids.Count; $i++) {
        foreach ($c in $all) { if ($c.ParentProcessId -eq $ids[$i] -and -not $ids.Contains([int]$c.ProcessId)) { $ids.Add([int]$c.ProcessId) } }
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
    [pscustomobject]@{
        PrivateMB = [math]::Round($p / 1MB, 1)
        WorkingSetMB = [math]::Round($w / 1MB, 1)
        WebViewCount = @(Get-TreeProcs $RootPid | Where-Object ProcessName -eq 'msedgewebview2').Count
    }
}
function Stop-Tree([int]$RootPid) {
    # Collect first, then stop: killing the root first would orphan the children from the lookup.
    Get-TreeProcs $RootPid | Stop-Process -Force -ErrorAction SilentlyContinue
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
