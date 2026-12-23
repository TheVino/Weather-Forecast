# Usage: idle-gate.ps1 -Exe <path> -Minutes <n>
# Runs the exe for n minutes, then prints tree RAM (private working set headline, summed working set secondary)
# and the tree's average CPU % over the last 60 s. Discards and repeats (max 3) if no msedgewebview2.exe is in the tree.
param([Parameter(Mandatory)][string]$Exe, [Parameter(Mandatory)][int]$Minutes)
. "$PSScriptRoot/tree.ps1"
$Exe = (Resolve-Path $Exe).Path
for ($attempt = 1; $attempt -le 3; $attempt++) {
    Assert-NoLeftover $Exe
    $p = Start-Process -FilePath $Exe -PassThru
    try {
        Start-Sleep -Seconds ([math]::Max(0, $Minutes * 60 - 60))
        # PID set fixed at t0: CPU delta only for PIDs alive at both ends; new/gone PIDs are reported, not summed.
        $t0 = @{}; Get-TreeProcs $p.Id | ForEach-Object { $t0[$_.Id] = $_.TotalProcessorTime.TotalSeconds }
        Start-Sleep -Seconds 60
        $now = @{}; Get-TreeProcs $p.Id | ForEach-Object { $now[$_.Id] = $_.TotalProcessorTime.TotalSeconds }
        $delta = 0.0
        foreach ($id in $t0.Keys) { if ($now.ContainsKey($id)) { $delta += $now[$id] - $t0[$id] } }
        $gone = @($t0.Keys | Where-Object { -not $now.ContainsKey($_) })
        $new = @($now.Keys | Where-Object { -not $t0.ContainsKey($_) })
        $m = Get-TreeMem $p.Id
    } finally { Stop-Tree $p.Id; Start-Sleep -Seconds 3 }
    if ($m.WebViewCount -ge 1) {
        $cpu = [math]::Round($delta / 60 / [Environment]::ProcessorCount * 100, 2)
        if ($gone -or $new) { Write-Warning "PIDs changed during CPU window, excluded from CPU: gone=[$($gone -join ',')] new=[$($new -join ',')]" }
        "private_mb=$($m.PrivateMB) workingset_sum_mb=$($m.WorkingSetMB) webview_procs=$($m.WebViewCount) cpu_pct_last60s=$cpu"; return
    }
    Write-Warning "attempt ${attempt}: no msedgewebview2.exe in tree, discarded"
}
throw "No valid run after 3 attempts"
