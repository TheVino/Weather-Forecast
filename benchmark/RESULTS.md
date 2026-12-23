# Benchmark: Tauri widget vs Python (pywebview)

Date: 2026-12-23

## Machine

- CPU: Intel Core i9-9900K @ 3.60 GHz (8 cores / 16 threads)
- RAM: 23.9 GB
- OS: Windows 11 Home, build 26300 (10.0.26300)
- WebView2 runtime: 159.0.4402.78

## What is compared

Both apps show the same page: the built widget (`dist/index.html`), city São Paulo, 360x330
frameless window, live data from Open-Meteo. The Tauri side is the release build
(`src-tauri/target/release/weather-forecast.exe`, CSP on). The Python side is `benchmark/app.py`
(pywebview 6.2.1 on the same WebView2 runtime, bundled as one exe by PyInstaller 6.22.3, Python
3.13.14). It saves the same city into its empty storage and reloads, so both draw the same
widget. Only the host shell differs.

## Results (median of 3 validated runs, alternating Tauri and Python)

| Metric | Tauri | Python | Ratio |
|---|---|---|---|
| Cold start (until a window exists in the process tree) | 366 ms | 1385 ms | 3.8x |
| Idle tree RAM at 60 s, private working set (headline) | 93.8 MB | 146.6 MB | 1.6x |
| Idle tree RAM at 60 s, summed working set (secondary) | 377.9 MB | 471.1 MB | 1.2x |
| Package size | 1.98 MiB (NSIS installer) | 12.5 MiB (single exe) | 6.3x |

Raw runs (start ms / private MB / summed MB):

- Tauri: 366 / 95.4 / 382.0, 382 / 92.6 / 375.3, 293 / 93.8 / 377.9
- Python: 2031 / 146.5 / 471.1, 1381 / 150.0 / 471.8, 1385 / 146.6 / 470.6

Private working set per process, MB (median of the runs above):

| Process | Tauri | Python |
|---|---|---|
| Host process | 4.0 (Rust exe) | 50.3 (Python) + 1.4 (PyInstaller bootloader) |
| WebView2 browser | 24.3 | 23.1 |
| WebView2 GPU | 27.4 | 30.6 |
| WebView2 renderer (the page) | 27.7 | 28.9 |
| WebView2 utility x2 + crashpad | 11.3 | 12.8 |

Almost all of the RAM gap is the host process: the Python interpreter stays resident (about 50 MB)
while the Rust shell takes 4 MB. WebView2 costs about the same in both (about 90 MB), and it is the
floor for any WebView-based widget. That is why the RAM target is "under 100 MB" and not the
original ~80 MB (see `docs/performance.md`).

## 1 h idle gate (`benchmark/idle-gate.ps1`, Tauri release build)

| Run | Private RAM | Summed RAM | CPU, last 60 s, % of the machine |
|---|---|---|---|
| Before the animation fix (looping CSS bob) | 56.6 MB | 168.9 MB | 4.63 (about 0.74 core) |
| Final build (motion budget, CSP) | 54.6 MB | 346.2 MB | 0.74 (about 0.12 core) |

RAM after an hour is lower than at 60 s because WebView2 trims idle memory. CPU depends on
whether the widget is visible: WebView2 stops painting when other windows cover it, and the
gate does not control that. The per-mood figures for a widget that is visible the whole time are
in `docs/performance.md` (10-18% of one core, 0.6-1.1% of this machine).

## Method

- `benchmark/measure.ps1 -Exe <path>` starts the exe and polls the process tree until any process
  has a main window (cold start; fails if none within 60 s). At 60 s it reads, over the whole
  tree: private working set per PID from `Win32_PerfRawData_PerfProc_Process.WorkingSetPrivate`
  (headline; this is what Task Manager shows as Memory) and the sum of `WorkingSet64` (secondary).
  It also prints the private MB of each process, labelled by WebView2 process type.
- The tree is built from `Win32_Process.ParentProcessId`, and a child counts only if it was
  created after its parent. Windows reuses PIDs, and without that check one run swept an
  unrelated emulator into the tree. Cleanup only ever stops the measured exe and
  `msedgewebview2.exe`.
- Summed `WorkingSet64` counts pages shared between processes once per process, so it overstates
  real memory; it is shown for reference only.
- Validation: before each run the script fails if a WebView2 browser using this app's profile (or
  the exe itself) is still running. A run with no `msedgewebview2.exe` in the tree is discarded
  and repeated (max 3 attempts).
- Visible CPU per mood: `benchmark/visible-cpu.ps1` (shows the desktop during the sample so the
  widget is on top).

## Caveats (read before quoting)

- Single machine, single day, n=3. Cold start varies between sessions (Tauri 293-1230 ms across
  today's runs, Python 1381-4223 ms); treat the millisecond values as indicative.
- Tauri reads its forecast from cache on start and refetches at most every 15 minutes. The Python
  app starts with empty storage and always fetches. One extra request in the first seconds is
  noise at the 60 s sample.
- pywebview sizes the outer window, so its client area is about 344x291 and clips the last row of
  the next days. That is a few pixels less to paint; it does not change the conclusion.
- In the second round, the Tauri tree picked up an unrelated process through PID reuse. That run
  was discarded and replaced with a clean one, after the tree check above was added.
- Cold start includes up to 10 ms polling delay plus one CIM query per poll on both sides.

## Reproduce

```
npm run tauri build
python -m venv benchmark/.venv
benchmark/.venv/Scripts/pip install -r benchmark/requirements.txt
benchmark/.venv/Scripts/pyinstaller --onefile --noconsole --name app --add-data "dist;dist" benchmark/app.py --distpath benchmark/dist --workpath benchmark/build
# Set São Paulo in the Tauri app once (tray > Trocar cidade), then quit it.
powershell -File benchmark/measure.ps1 -Exe src-tauri/target/release/weather-forecast.exe
powershell -File benchmark/measure.ps1 -Exe benchmark/dist/app.exe
powershell -File benchmark/idle-gate.ps1 -Exe src-tauri/target/release/weather-forecast.exe -Minutes 60
```
