# Benchmark: Tauri widget vs Python (pywebview)

Date: 2026-12-23

## Machine

- CPU: Intel Core i9-9900K @ 3.60 GHz (8 cores / 16 threads)
- RAM: 23.9 GB
- OS: Windows 11 Home, build 26300 (10.0.26300)
- WebView2 runtime: 159.0.4402.78

## Results (median of 3 runs)

| Metric | Tauri (release exe) | Python (PyInstaller onefile) |
|---|---|---|
| Cold start (until a window exists in the process tree) | 1757 ms | 3430 ms |
| Idle tree RAM at 60 s (app + all msedgewebview2.exe children) | 413.5 MB | 532.1 MB |
| Package size | 1.96 MiB (NSIS installer, 2,051,791 B) | 12.5 MiB (single exe, 13,073,427 B) |

Raw runs (start ms / tree MB):

- Tauri: 1890 / 29.4 (outlier, see below), 1757 / 419.4, 1706 / 413.5
- Python: 5640 / 531.7, 3430 / 534.4, 3197 / 532.1

## Method

- `benchmark/measure.ps1 -Exe <path>` starts the exe and polls the process tree until any process has a main window (cold start). At 60 s it sums `WorkingSet64` over the whole tree (children found recursively through `Win32_Process.ParentProcessId`), then stops that tree only.
- Working set counts shared pages once per process, so tree sums over-count shared memory. The same method is applied to both stacks.
- Runtime numbers for Tauri come from `src-tauri/target/release/app.exe` (same binary the NSIS installer ships). The installer was not run. Its size comes from `src-tauri/target/release/bundle/nsis/`.
- Python side: `benchmark/app.py`, a 360x300 frameless pywebview window, bundled with `pyinstaller --onefile --noconsole --add-data "dist;dist"`. pywebview used the EdgeChromium (WebView2) backend: the process tree holds the 2 `app.exe` processes (bootloader plus Python) and 6 `msedgewebview2.exe`.
- Tauri tree: `app.exe` (about 29 MB) plus 7 `msedgewebview2.exe`; most RAM sits in the WebView2 children for both stacks.

## Caveats (read before quoting)

- The comparison favours Python. The Python window shows only `demo.html` (a lighter static page), while Tauri runs the full widget (data fetch, mascot, tray, settings window). Despite that, Tauri used less RAM and started faster.
- Tauri state during measurement: no saved city was detectable in the app's localStorage, so it showed the "Escolha uma cidade" state with one main window. A configured widget with forecast data may use more RAM.
- Outliers: 2 of 6 Tauri runs (one in each measurement batch) reported about 29 MB, i.e. the `app.exe` process alone with no WebView2 children in its tree. It did not reproduce in 5 further runs (each with 8 processes, 404-420 MB, stable from 10 s to 60 s). Cause not established; the likely explanation is a WebView2 browser process from a previous run still holding the profile, so the new app attached to it outside the measured tree. The median of 3 hides this. The earlier batch gave 410.5, 29.3, 419.7 MB.
- Cold start includes up to 10 ms polling delay plus one CIM query per poll, so it has some tens of ms of measurement overhead on both sides.
- Single machine, single day, n=3. The Python first run (5640 ms) shows a cold-cache effect from onefile extraction.
- Idle check (`benchmark/idle-gate.ps1`, Tauri release exe, 1 minute smoke test only): 412.9 MB tree RAM, 0.16 % average CPU over the last 60 s. This is a test of the script, not the 1 h acceptance gate.

## Reproduce

```
npm run tauri build
python -m venv benchmark/.venv
benchmark/.venv/Scripts/pip install -r benchmark/requirements.txt
benchmark/.venv/Scripts/pyinstaller --onefile --noconsole --name app --add-data "dist;dist" benchmark/app.py --distpath benchmark/dist --workpath benchmark/build
powershell -File benchmark/measure.ps1 -Exe src-tauri/target/release/app.exe
powershell -File benchmark/measure.ps1 -Exe benchmark/dist/app.exe
```
