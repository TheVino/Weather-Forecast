# Benchmark: Tauri widget vs Python (pywebview)

Date: 2026-12-23

## Machine

- CPU: Intel Core i9-9900K @ 3.60 GHz (8 cores / 16 threads)
- RAM: 23.9 GB
- OS: Windows 11 Home, build 26300 (10.0.26300)
- WebView2 runtime: 159.0.4402.78

## Results (median of 3 validated runs)

| Metric | Tauri (release exe) | Python (PyInstaller onefile) |
|---|---|---|
| Cold start (until a window exists in the process tree) | 525 ms | 2071 ms |
| Idle tree RAM at 60 s, private working set (headline) | 88.0 MB | 212.1 MB |
| Idle tree RAM at 60 s, summed working set (secondary) | 414.4 MB | 533.6 MB |
| Package size | 1.96 MiB (NSIS installer, 2,051,791 B) | 12.5 MiB (single exe, 13,073,427 B) |

Raw runs (start ms / private MB / summed WS MB):

- Tauri: 838 / 88.0 / 416.2, 525 / 85.1 / 412.1, 505 / 89.9 / 414.4
- Python: 2157 / 213.8 / 537.5, 2071 / 210.0 / 529.7, 1934 / 212.1 / 533.6

Tree composition: Tauri = app.exe + 7 msedgewebview2.exe; Python = 2 app.exe (bootloader + Python) + 6 msedgewebview2.exe.
Versions: pywebview 6.2.1, PyInstaller 6.22.3, Python 3.13.14, WebView2 runtime 159.0.4402.78.

## Method

- `benchmark/measure.ps1 -Exe <path>` starts the exe and polls the process tree until any process has a main window (cold start; fails if none within 60 s). At 60 s it reads, over the whole tree (children found recursively through `Win32_Process.ParentProcessId`): private working set per PID from `Win32_PerfRawData_PerfProc_Process.WorkingSetPrivate` (headline; this is what Task Manager shows as Memory) and the sum of `WorkingSet64` (secondary). It then stops that tree only.
- Summed `WorkingSet64` counts pages shared between processes once per process, so it overstates real memory; it is shown for reference only.
- Validation: before each run the script fails loudly if a WebView2 browser using this app's profile (or the exe itself) is still running, and it never kills processes it did not start. After sampling, a run with no `msedgewebview2.exe` in the tree is discarded and repeated (max 3 attempts, then fails).
- Runtime numbers for Tauri come from `src-tauri/target/release/app.exe` (the binary name at measurement time; it is now `weather-forecast.exe`; same binary the NSIS installer ships). The installer was not run. Its size comes from `src-tauri/target/release/bundle/nsis/`.
- Python side: `benchmark/app.py`, a 360x300 frameless pywebview window, bundled with `pyinstaller --onefile --noconsole --add-data "dist;dist"`. pywebview used the EdgeChromium (WebView2) backend (see tree composition above).

## Caveats (read before quoting)

- The two runs show different pages, so this is not a like-for-like comparison and "favours Python" is not established. The Tauri runs had no city configured (no data fetch, no mascot, settings window open), while the Python window rendered four animated mascots (`demo.html`). The numbers will be re-measured with a city configured.
- Tauri state during measurement: no saved city was detectable in the app's localStorage, so it showed the "Escolha uma cidade" state with one main window. A configured widget with forecast data may use more RAM.
- Earlier, unvalidated runs (summed working set only) gave Tauri 413.5 MB and 2 of 6 runs of about 29 MB (app.exe alone, WebView2 children missing from the measured tree) and cold starts around 1.7 s (Python 3.4 s). Those outliers were not reproducible and the validation above guards against them; the cold starts were also slower, likely because the machine was busy with the Tauri build and WebView2 caches were cold. They are superseded by the table, but cold start varies by about 3x between sessions on this machine, so treat the ms values as indicative.
- Cold start includes up to 10 ms polling delay plus one CIM query per poll, a small measurement overhead on both sides.
- Single machine, single day, n=3.
- Idle check (`benchmark/idle-gate.ps1`, Tauri release exe, 1 minute smoke test only): private 87.9 MB, summed working set 416 MB, 0.17 % average CPU over the last 60 s. In a 1 minute run the CPU window starts right after launch, so processes spawned during it are reported and excluded from the CPU figure; the real 1 h gate does not have this issue. This is a test of the script, not the 1 h acceptance gate.
- The ~80 MB gate is on private working set: the Tauri tree sits just above it (about 88 MB), most of it in the WebView2 children.

## Reproduce

```
npm run tauri build
python -m venv benchmark/.venv
benchmark/.venv/Scripts/pip install -r benchmark/requirements.txt
benchmark/.venv/Scripts/pyinstaller --onefile --noconsole --name app --add-data "dist;dist" benchmark/app.py --distpath benchmark/dist --workpath benchmark/build
powershell -File benchmark/measure.ps1 -Exe src-tauri/target/release/weather-forecast.exe
powershell -File benchmark/measure.ps1 -Exe benchmark/dist/app.exe
```
