# Usage: measure.ps1 -Exe <path>
# Prints cold start ms (first window in tree) and tree RAM at 60 s: private working set (headline) and
# summed working set. A run is discarded and repeated (max 3 attempts) if no msedgewebview2.exe is in the tree.
param([Parameter(Mandatory)][string]$Exe)
. "$PSScriptRoot/tree.ps1"
$Exe = (Resolve-Path $Exe).Path
for ($attempt = 1; $attempt -le 3; $attempt++) {
    Assert-NoLeftover $Exe
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    $p = Start-Process -FilePath $Exe -PassThru
    try {
        $startMs = $null
        while ($sw.Elapsed.TotalSeconds -lt 60) {
            # onefile PyInstaller: window belongs to a child, so look at the whole tree.
            if (Get-TreeProcs $p.Id | Where-Object { $_.MainWindowHandle -ne 0 }) { $startMs = $sw.ElapsedMilliseconds; break }
            Start-Sleep -Milliseconds 10
        }
        if ($null -eq $startMs) { throw "No window appeared within 60 s" }
        $wait = 60000 - $sw.ElapsedMilliseconds
        if ($wait -gt 0) { Start-Sleep -Milliseconds $wait }
        $m = Get-TreeMem $p.Id
    } finally { Stop-Tree $p.Id; Start-Sleep -Seconds 3 }  # let the OS reap the tree
    if ($m.WebViewCount -ge 1) { "start_ms=$startMs private_mb=$($m.PrivateMB) workingset_sum_mb=$($m.WorkingSetMB) webview_procs=$($m.WebViewCount)"; "  per_process_private_mb: $($m.Breakdown)"; return }
    Write-Warning "attempt ${attempt}: no msedgewebview2.exe in tree, discarded"
}
throw "No valid run after 3 attempts"
