# Weather Forecast

A Windows desktop weather widget with an animated cloud mascot. Built with Tauri v2, vanilla TypeScript and Rust.

![Demo of the four mascot moods](docs/images/demo.gif)

![The widget on the desktop, light theme in Portuguese](docs/images/widget.png) ![The widget in the dark theme, in English](docs/images/widget-dark.png)

## What it does

- Lives on the desktop behind your windows and stays there after Win+D.
- Today in detail (temperature, feels-like, wind, rain chance, next 16 hours) and a summary of the next six days.
- In Portuguese (pt-BR) or English. On the first run it is Portuguese if Windows is in Portuguese, otherwise English.
- Themes: System (follows Windows), Light or Dark.
- Right-click the widget for its menu: refresh, change city, lock position, start with Windows, language, theme and quit. The tray icon menu has the same items.
- "Nuvenzinha", a cloud mascot with four moods (sun, cloudy, rain, night) that moves at random, never on a loop.
- Open-Meteo data, no API key or account. Offline, it shows the last forecast.

What changed in each version: [CHANGELOG.md](CHANGELOG.md).

## Download

Open the [latest release](https://github.com/TheVino/Weather-Forecast/releases/latest) and download one of these files:

| File | Pick it if |
|---|---|
| `Weather.Forecast_x.y.z_x64-setup.exe` | You want a normal install, with a Start menu entry and an uninstaller. Recommended for most people. |
| `Weather.Forecast_x.y.z_x64-portable.zip` | You prefer not to install anything. Unzip it to any folder and run `weather-forecast.exe`. |

Both run the same program. They need Windows 10 or 11 with the WebView2 runtime; Windows 11 already includes it. The installer asks for English or Portuguese (Brazil), and the uninstaller uses the same choice; this does not set the language of the widget. On the first run the widget asks for your city.

### "Windows protected your PC"

Windows shows this blue screen for every program that has no paid code-signing certificate, and this free project has none. It does not mean a virus was found. Click "More info", then "Run anyway". It usually appears only the first time you open the installer or the portable `weather-forecast.exe`.

### Can I trust the file? (optional)

The code is open, and the release files are built by GitHub's servers from this repository, not on the author's PC. You can check this yourself:

1. **The file is exactly the one published here.** Open PowerShell in the folder where you saved it and run:

   ```powershell
   Get-FileHash .\Weather.Forecast_1.0.2_x64-setup.exe
   ```

   Compare the long code it prints with the line for the same file in `SHA256SUMS.txt` on the release page. Upper or lower case does not matter. If one character differs, do not run the file.

2. **GitHub built the file from this code** (for people who use the [GitHub CLI](https://cli.github.com/)):

   ```
   gh attestation verify Weather.Forecast_1.0.2_x64-setup.exe --repo TheVino/Weather-Forecast
   ```

   A successful check proves that the file came out of this repository's release workflow and was not changed afterwards.

Both checks work the same way for the `.zip`.

### Removing it

- **Installer:** use "Add or remove programs". The uninstaller also removes the "start with Windows" entry.
- **Portable:** if you turned on "Start with Windows" (Iniciar com o Windows) in the menu, turn it off first. Then choose "Quit" (Sair) and delete the folder.

Your city and settings are stored in `%LOCALAPPDATA%\com.thevino.weatherforecast`, and the widget position in `%APPDATA%\com.thevino.weatherforecast`. If those folders are still there afterwards, delete them.

## Build from source

Requirements: Node 24, Rust (stable) and the MSVC build tools (Visual Studio Build Tools with the C++ workload).

```
npm ci
npm run tauri dev      # run in development
npm run tauri build    # NSIS installer in src-tauri/target/release/bundle/nsis/
npm test               # frontend tests (Vitest)
cargo test --manifest-path src-tauri/Cargo.toml
```

`cargo test` needs the built frontend, so run `npm run build` first.

## From a 28-line Python script to a desktop app

This repository started as a 28-line Python script that asked for a city and printed the weather from the OpenWeatherMap API. It needed a personal API key hard-coded in the source, and that key ended up in the public repository (it has since been revoked).

![The original command-line script](docs/images/legacy-cli.png)

The project was rewritten as a real desktop widget for two reasons: to have something to glance at daily, and to make the repository a finished product with tests, CI and a downloadable installer. The old script is still in the git history.

## Why Tauri instead of Python

A stability and footprint requirement drove the choice: the widget must not freeze, crash or use a lot of memory, since it runs all day.

| Option | Trade-off | Verdict |
|---|---|---|
| Tauri v2 (WebView2 + small Rust shell, TypeScript frontend) | Small RAM and installer. Tray, transparent always-on-bottom window, autostart and the installer bundler are built in. Needs the Rust toolchain; the Rust code stays minimal. | Chosen |
| Python + pywebview | Familiar language, reuses the HTML mascot. Desktop pinning and tray need manual Win32 work; PyInstaller executables are often flagged by antivirus, which is a poor fit for a downloadable release. | Rejected |
| Electron | Easiest JavaScript-only development, but a much larger memory and installer footprint. | Rejected |

For a like-for-like comparison, `benchmark/` contains a minimal Python + pywebview app (`benchmark/app.py`) that loads the same built widget page with the same city, bundled with PyInstaller. Both use the WebView2 runtime, so only the host shell differs. Median of 3 validated runs on one Windows 11 machine:

| Metric | Tauri (release exe) | Python (PyInstaller onefile) |
|---|---|---|
| Cold start (until a window exists in the process tree) | 366 ms | 1385 ms |
| Idle RAM at 60 s, private working set (headline) | 93.8 MB | 146.6 MB |
| Idle RAM at 60 s, summed working set (secondary) | 377.9 MB | 471.1 MB |
| Package size | 1.98 MiB (NSIS installer) | 12.5 MiB (single exe) |

Where the difference comes from: WebView2 costs about 90 MB in both apps, and that is the floor for any WebView-based widget. The host process is 4 MB for the Rust shell and about 50 MB for the Python interpreter.

After one hour idle, the Tauri widget sat at 54.6 MB of private memory (WebView2 trims idle memory) and 0.74% CPU of the machine. The CPU figure came down from 4.63% once the mascot stopped looping its animations; see [docs/performance.md](docs/performance.md).

Method: `benchmark/measure.ps1` starts the executable, polls its process tree (including the WebView2 child processes) until a window exists, and at 60 seconds reads the private working set of every process in the tree, which is the figure Task Manager shows as Memory. The summed working set counts shared pages once per process, so it overstates real memory and is listed for reference only. Single machine, single day, n=3; cold start varies between sessions, so treat the millisecond values as indicative.

Full method, raw runs, caveats and reproduction steps: [benchmark/RESULTS.md](benchmark/RESULTS.md).

## Why Open-Meteo

- No API key, so there is nothing secret in the repository (the original script's key leaked through its public repo).
- One request returns current conditions, hourly data and a multi-day daily forecast.
- Keyless city search through its geocoding API.
- Free for non-commercial use.

## The mascot

The mascot's life comes from random behaviour, not looping animations:

- Blink intervals are random, with occasional double blinks. Gaze direction and duration are random, raindrops spawn at random, and stars twinkle at random times.
- Each mood has its own occasional reaction: sun giggles, cloudy gives a suspicious "hmm", rain lets a tear roll down, night yawns or dozes off.
- The eyes follow the mouse cursor while it is over the widget.
- Nothing loops. Ambient moves (a gentle float, the sun's glow and rays, the night stars) share one random slot every 8-18 s, and rain falls in showers with dry pauses.
- Changing mood cross-fades and cancels every timer of the previous mood. Timers pause while the window is hidden to save CPU.

A looping CSS bob once cost about half a CPU core while the widget was visible. The case study on how that was measured and fixed, and the rules that now keep animation cheap, is in [docs/performance.md](docs/performance.md). Visible CPU per mood is now 10-18% of one core, and close to zero when other windows cover the widget.

Forecast icons are custom SVGs in the same soft style rather than emoji, because emoji render differently across Windows builds.

## Project structure

```
src/
  app/        refresh loop, request coalescing, formatting
  mascot/     mascot SVG, random scheduler, styles
  store/      settings and offline cache
  ui/         widget and settings window rendering, icons
  weather/    Open-Meteo client, response parsing, WMO code to mood mapping
src-tauri/    Rust shell: window, tray, autostart, position persistence
benchmark/    Python + pywebview comparison app and measurement scripts
docs/         design spec, implementation plan, images
index.html    widget entry point
settings.html city picker entry point
demo.html     standalone mascot demo
```

Tests live next to the code they cover (`*.test.ts`), plus Rust unit tests in `src-tauri/src`. CI runs both on every push; pushing a `v*` tag builds the installer and attaches it to a draft GitHub Release.

## License

[MIT](LICENSE). Weather data from [Open-Meteo](https://open-meteo.com/) (CC BY 4.0).
