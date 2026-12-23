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
function Get-TreeMB([int]$RootPid) {
    [math]::Round(((Get-TreeProcs $RootPid | Measure-Object WorkingSet64 -Sum).Sum) / 1MB, 1)
}
function Stop-Tree([int]$RootPid) {
    # Collect first, then stop: killing the root first would orphan the children from the lookup.
    Get-TreeProcs $RootPid | Stop-Process -Force -ErrorAction SilentlyContinue
}
