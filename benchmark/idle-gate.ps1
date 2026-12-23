# Usage: idle-gate.ps1 -Exe <path> -Minutes <n>
# Runs the exe for n minutes, then prints tree RAM and tree average CPU % over the last 60 s.
param([Parameter(Mandatory)][string]$Exe, [Parameter(Mandatory)][int]$Minutes)
. "$PSScriptRoot/tree.ps1"
$p = Start-Process -FilePath $Exe -PassThru
try {
    Start-Sleep -Seconds ([math]::Max(0, $Minutes * 60 - 60))
    # Fixed PID set: processes that exit during the window would skew the delta, so re-listing at both ends and summing per PID.
    $t0 = @{}; Get-TreeProcs $p.Id | ForEach-Object { $t0[$_.Id] = $_.TotalProcessorTime.TotalSeconds }
    Start-Sleep -Seconds 60
    $delta = 0.0
    Get-TreeProcs $p.Id | ForEach-Object {
        $prev = if ($t0.ContainsKey($_.Id)) { $t0[$_.Id] } else { 0 }
        $delta += $_.TotalProcessorTime.TotalSeconds - $prev
    }
    $cores = [Environment]::ProcessorCount
    $cpu = [math]::Round($delta / 60 / $cores * 100, 2)
    "tree_mb=$(Get-TreeMB $p.Id) cpu_pct_last60s=$cpu"
} finally { Stop-Tree $p.Id }
