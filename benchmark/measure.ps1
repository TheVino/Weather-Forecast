# Usage: measure.ps1 -Exe <path>   Prints cold start ms (first window in tree) and tree RAM MB at 60 s.
param([Parameter(Mandatory)][string]$Exe)
. "$PSScriptRoot/tree.ps1"
$sw = [System.Diagnostics.Stopwatch]::StartNew()
$p = Start-Process -FilePath $Exe -PassThru
try {
    $startMs = $null
    while ($sw.Elapsed.TotalSeconds -lt 60) {
        # onefile PyInstaller: window belongs to a child, so look at the whole tree.
        if (Get-TreeProcs $p.Id | Where-Object { $_.MainWindowHandle -ne 0 }) { $startMs = $sw.ElapsedMilliseconds; break }
        Start-Sleep -Milliseconds 10
    }
    $wait = 60000 - $sw.ElapsedMilliseconds
    if ($wait -gt 0) { Start-Sleep -Milliseconds $wait }
    $mb = Get-TreeMB $p.Id
    "start_ms=$startMs tree_mb=$mb"
} finally { Stop-Tree $p.Id }
Start-Sleep -Seconds 3  # let the OS reap the tree before the next run
