# Weather Widget: design

Date: 2026-12-22
Status: approved

## Intent

Turn the old 28-line Python script (`weatherForecast.py`, public repo
`github.com/TheVino/Weather-Forecast`) into a real Windows desktop widget.

Two reasons, both equal:

1. **Daily use.** The owner wants to glance at the desktop and know how to prepare for
   today (detailed) and the next days (overview): rain, sun, temperature.
2. **Portfolio.** The repo must look like a finished product: clean code, README with
   screenshots/GIF, installer download, and a write-up comparing Tauri with Python
   (the owner's usual language) as a highlighted project detail.

## Goals

- Widget pinned to the Windows desktop (behind other windows), plus a tray icon near the clock.
- Today in detail: current conditions plus hour-by-hour forecast.
- Next days as an overview: icon, max/min, rain chance.
- An animated cloud mascot ("Nuvenzinha") that reflects the weather and feels alive through
  **random** behaviour, not looping animations.
- Downloadable Windows installer from GitHub Releases.

## Non-goals

- macOS/Linux builds (Tauri could do it later; not tested or promised now).
- Multiple cities at once, weather alerts, notifications, maps, radar.
- Theming/skin system. One design, done well.
- Commercial use.

## Anti-goals (failure even if it "works")

- **Freezing, crashing, or heavy resource use.** The owner used and customised Rainmeter and
  it kept freezing. Stability and low footprint beat every visual feature. Targets: idle RAM
  under 100 MB (private working set of the whole tree; owner raised it from ~80 MB on 2026-12-23 because WebView2 alone takes about 86 MB), CPU near 0% when idle, runs for days without restart.
- Breaking after the PC sleeps/hibernates, or showing a blank widget when offline.
- Any API key or secret in the repo. (The old OpenWeatherMap key leaked via the public repo;
  the owner has already revoked it.)

## Constraints

- Windows 11 (owner's machine). WebView2 ships with it.
- Weather data: **Open-Meteo** (`api.open-meteo.com/v1/forecast`), no key, free for
  non-commercial use (<10k calls/day). City search: Open-Meteo geocoding API
  (`geocoding-api.open-meteo.com/v1/search`), also keyless.
- UI language: Portuguese (pt-BR). Units: °C, km/h, 24h clock.

## Approaches considered

| Option | Trade-off | Verdict |
|---|---|---|
| **Tauri v2** (WebView2 + small Rust shell, TS frontend) | ~40-60 MB RAM, ~5-10 MB installer. Tray, transparent always-on-bottom window, autostart, MSI bundler built in. Needs Rust toolchain installed; Rust code stays minimal. | **Chosen** |
| Python + pywebview | Owner's familiar language, reuses the HTML mascot. Desktop pinning and tray need manual Win32 work; PyInstaller `.exe` often flagged by antivirus, bad look for portfolio downloads. | Rejected |
| Electron | Easiest JS-only dev, but ~150 MB+ RAM and 100 MB+ installer. Contradicts the "must not be heavy" anti-goal. | Rejected |

The owner picked Tauri and wants the Tauri-vs-Python comparison written up in the README
(measured numbers where possible: RAM, installer size, startup time).

## What was decided

### Widget layout

Approved sketch (exact styling left to the builder, matching the mascot's soft look):

```
┌──────────────────────────────┐
│  (mascot)   25°  Nublado     │
│             Rio de Janeiro   │
│  Hoje: 09h 12h 15h 18h 21h   │
│        [i] [i] [i] [i] [i]   │
│        24° 28° 29° 26° 24°   │
│        chuva 10% 20% 70% ... │
├──────────────────────────────┤
│ Ter [i] 30/22  Qua [i] 26/21 │
└──────────────────────────────┘
```

`[i]` = custom SVG weather icon.

**No emoji anywhere**: not in the UI, the icons, the README, the docs, or commit messages.
This is the owner's explicit rule.

- **Today (detailed):** current temp, condition text, city. Hourly strip with temp, icon and
  rain probability.
- **Next days (overview):** weekday, icon, max/min.

### Placement and behaviour

- Frameless, transparent window that sits **on the desktop, behind all windows**
  (Rainmeter-style). It does not appear in the taskbar.
- The user can drag it to a position; the position is remembered across restarts.
- **Tray icon** near the clock: settings and quit live here. Minimum menu: refresh now,
  change city, lock position (toggle), start with Windows (toggle), quit.
- *(Builder's call)* The window is exactly the widget's size, so it never covers desktop
  icons outside its rectangle. It is fully interactive (no click-through). It can be dragged
  by holding anywhere on it, unless "lock position" is on.
- *(Builder's call)* Fixed logical size, roughly 360×300 px (tuned to fit the layout), using
  Tauri logical pixels so it scales with DPI. If the saved position falls off every visible
  monitor (layout changed), clamp it back onto the primary monitor.
- *(Builder's call)* **City picker = a separate, small, normal (focusable, decorated) settings
  window**, not the widget itself. A desktop-pinned window takes focus poorly for typing.
  It opens on first run (no city saved) and from the tray's "change city". It has a search
  field, a results list (name, region, country), and a click to select. This is a second
  frontend entry point.

### Mascot: "Nuvenzinha" (cloud)

The approved reference implementation is
`.superpowers/brainstorm/4239-1797987299/content/nuvem-v4.html`. Port its SVG and JS
faithfully. It defines:

- 4 moods: **sol, nublado, chuva, noite**. Each has its own body gradient (light from top-left,
  soft floor shadow), brows, eyelids, and filled mouth shape.
- Eyes in the "chuva" style in every mood (large, gradient, two highlights). Mood comes from
  brows and eyelids, never from squashing the eye.
- **Random behaviour (a hard requirement, not loops):** random blink intervals with occasional
  double blinks, random gaze direction and duration, randomly spawned raindrops, random star
  twinkle. Per-mood random reactions:
  - sol: giggle (eyes become ^ ^, mouth opens a bit)
  - nublado: suspicious "hmm" (mouth to the side, glance)
  - chuva: a tear rolls down
  - noite: yawn or doze off with a "z"
- Eyes follow the mouse cursor while it is over the widget.
- ~~Only the gentle body bob and the sun rays may loop.~~ Superseded on 2026-12-23: **nothing
  loops**. A visible looping animation cost about half a CPU core. Ambient moves (float, glow,
  rays, stars) share one random slot every 8-18 s; rain falls in showers; blinks, glances and
  reactions keep their own timers. Rules, measurements and rationale: `docs/performance.md`.

The owner rejected thin stroked mouths ("looks like a low-res line") and an oversized
sun mouth. v4's sizes are the approved ones.

*(Builder's call)* Port it as **one mascot instance** whose mood can change. On a mood
change, cross-fade (~400 ms) to the new mood. Every timer and animation of the old mood must
be cancelled; the reference never cancels them, so this is a required refactor of the
"faithful port". The look and behaviour stay as in v4; only the plumbing changes.

*(Builder's call)* Forecast icons (hourly strip and next days) are **custom SVGs in the
mascot's soft style**, not emoji, because emoji render differently across Windows builds.
Each icon comes from the WMO code (and `is_day` for the hourly strip). Rain probability is
always shown as a number; it does not decide the icon.

### Weather data

- One `forecast` call per refresh with `current`, `hourly` and `daily` variables, plus
  `timezone=auto`.
- Refresh every 15 minutes. Also refresh right after the PC wakes from sleep or the network
  comes back.
- **Offline:** keep the last successful response cached on disk and keep showing it, with
  "atualizado há X min" visible. Never show a blank widget.
- City: chosen by name via the geocoding search. Stored lat/lon/name. First run asks for
  the city.

### Weather → mood mapping (builder's call, written down here)

Open-Meteo returns WMO weather codes and `is_day`:

| WMO codes | Mood |
|---|---|
| 0, 1 | sol (noite if `is_day=0`) |
| 2, 3, 45, 48 | nublado (noite if `is_day=0`) |
| 51-67, 80-82, 95-99 | chuva (storms map to chuva for now) |
| 71-77, 85-86 (snow, rare in Brazil) | nublado |

At night, rain still shows "chuva".

### Repository

- Same GitHub repo (`TheVino/Weather-Forecast`). The new project replaces the old script on
  the main branch; git history keeps the old version. The README tells the "started as a
  28-line Python script" story.
- `.gitignore` covers `.superpowers/`, build output, `node_modules`, and `target`.
- README in English, with screenshots/GIF of the mascot moods, install instructions, a
  "Tauri vs Python" section, and the reasons behind the API choice.
- GitHub Actions builds the Windows installer on version tags and attaches it to a Release.
- *(Builder's call)* Installer: Tauri's NSIS `-setup.exe`. It is **unsigned**, because a code
  signing certificate costs money every year. The README warns about the SmartScreen prompt
  and says how to get past it ("More info" → "Run anyway").

## Left to the builder

- Frontend tooling: vanilla TypeScript + Vite is the expected default. Don't add a UI framework
  unless there's a concrete need.
- Tauri plugins to use (autostart, window-state, etc.) and how to cache data on disk.
- Exact hourly window (e.g. next 12 hours vs. rest of today), how many days (5-7), and
  which extra current values to show (feels-like, wind, UV, humidity) within the sketch's space.
- Visual styling of the panel around the mascot.
- Tests: at least the weather-code→mood mapping and forecast parsing.

### Win+D ("show desktop"): owner's decision

The widget is a normal always-on-bottom window (no WorkerW/Progman reparenting: that is
fragile across Windows builds and is the Rainmeter-style hack the owner wants to avoid).
When Win+D or anything else minimizes or hides it, the app **detects this and restores
itself** right away. A brief flicker is acceptable. Verify this early on the owner's machine;
it is the classic desktop-widget pitfall.

### Tauri vs Python comparison: owner's decision

Build a **minimal Python + pywebview version** in `benchmark/` that shows the same mascot
page. It needs no weather or tray features, only enough to be a fair "same UI, other
stack" comparison. Measure both builds for idle RAM, installer/package size and cold
start time. The README publishes the measured numbers, with how they were measured.

## Known risks to check early

- **Win+D auto-restore** (see above): confirm it works and doesn't loop or steal focus.
- WebView2 timers get throttled when the window is hidden or occluded. The random scheduler
  must tolerate that, and should ideally pause while hidden to save CPU.
  *(Builder's call)* Pause all mascot timers on `visibilitychange` (hidden). The
  resource targets in Anti-goals are a **pass/fail acceptance gate**: measure them with Task
  Manager after one hour of idle running. If a target is missed, fix it before release.
- Behaviour after sleep/resume and on multi-monitor or DPI changes.
