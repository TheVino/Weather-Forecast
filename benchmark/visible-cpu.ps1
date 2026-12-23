# Usage: visible-cpu.ps1 -Exe <path> [-Warm 10] [-Window 60]
# CPU of the app's process tree while the widget is VISIBLE, per process type, in % of one core.
# The widget sits behind other windows and WebView2 stops painting when it is covered, so this
# script shows the desktop (Shell ToggleDesktop, same as Win+D) for the whole sample and restores
# the windows afterwards. Do not touch the PC while it runs.
param([Parameter(Mandatory)][string]$Exe, [int]$Warm = 10, [int]$Window = 60)
. "$PSScriptRoot/tree.ps1"
$Exe = (Resolve-Path $Exe).Path
Assert-NoLeftover $Exe
$p = Start-Process -FilePath $Exe -PassThru
$sh = New-Object -ComObject Shell.Application
try {
    $sh.ToggleDesktop()  # desktop shown: the Win+D watcher lifts the widget to topmost
    Start-Sleep $Warm
    $label = @{}
    Get-CimInstance Win32_Process | ForEach-Object {
        $l = $_.Name
        if ($l -eq 'msedgewebview2.exe') { $l = if ($_.CommandLine -match '--type=(\S+)') { $Matches[1] } else { 'browser' } }
        $label[[int]$_.ProcessId] = $l
    }
    $t0 = @{}; Get-TreeProcs $p.Id | ForEach-Object { $t0[$_.Id] = $_.TotalProcessorTime.TotalSeconds }
    Start-Sleep $Window
    $total = 0
    Get-TreeProcs $p.Id | ForEach-Object {
        if ($t0.ContainsKey($_.Id)) {
            $pct = ($_.TotalProcessorTime.TotalSeconds - $t0[$_.Id]) / $Window * 100
            $total += $pct
            "{0,-22} {1,6:N1}% of one core" -f $label[$_.Id], $pct
        }
    }
    "TOTAL                  {0,6:N1}% of one core ({1:N2}% of the machine)" -f $total, ($total / [Environment]::ProcessorCount)
} finally {
    $sh.ToggleDesktop()
    Stop-Tree $p.Id
}
