# Weather Widget Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the old 28-line Python script with a Windows desktop weather widget. It sits on the
desktop, has a tray icon and an animated cloud mascot with random behaviour, and uses Open-Meteo data.

**Architecture:** Tauri v2 app. The frontend (vanilla TypeScript + Vite, 3 HTML entries: widget,
settings, demo) does all the weather logic, rendering and mascot animation. It talks to Open-Meteo
directly and persists to `localStorage`. The Rust side stays minimal: windows, tray menu,
autostart, single instance, saving the window position, and the Win+D watcher.

**Tech Stack:** Tauri 2, TypeScript, Vite, Vitest + jsdom, Rust (stable, MSVC),
tauri-plugin-autostart, tauri-plugin-window-state, tauri-plugin-single-instance, Open-Meteo APIs,
Python 3.13 + pywebview + PyInstaller (benchmark only), GitHub Actions + tauri-action.

**Spec:** `docs/superpowers/specs/2026-12-22-weather-widget-design.md`. Read it before any task.
The approved mascot reference is
`.superpowers/brainstorm/4239-1797987299/content/nuvem-v4.html`.

## Global Constraints

- **No emoji anywhere:** UI, icons, README, docs, code comments, commit messages.
- No API keys or secrets in the repo. Open-Meteo is keyless.
- Forecast API: `https://api.open-meteo.com/v1/forecast`. Geocoding: `https://geocoding-api.open-meteo.com/v1/search`.
- UI copy in Portuguese (pt-BR). README, code identifiers and comments in English.
- Units: °C, km/h, 24h clock (`15h`).
- Refresh every 15 minutes. Offline: keep showing the cached forecast, never a blank widget.
- Widget window: frameless, transparent, always-on-bottom, no taskbar entry, fixed logical size ~360×300 (tune to the layout; record the final value in `tauri.conf.json`).
- Resource gate: idle RAM under 100 MB (was ~80 MB; raised by the owner on 2026-12-23) and CPU near 0% after 1 h idle (see Task 10 for how it is measured).
- Data from the network (city names, API strings) goes into the DOM via `textContent` only. `innerHTML` is for trusted constant SVG only.
- Mascot behaviour is random (scheduler with random delays). Only the body bob and the sun rays may loop.
- Do not add a UI framework, a state library or a date library.
- Commits: Conventional Commits, ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Work on branch `widget`. **Never push or open a PR without asking the owner first.**
- App identity: productName `Weather Forecast`, identifier `com.thevino.weatherforecast`, version `1.0.0`.

## Review Focus

1. **City names with accents, spaces or markup** (`São Paulo`, `<img src=x onerror=alert(1)>`). Expect a correctly encoded URL and the name rendered as plain text. Tests: Task 3 (`searchCities encodes`), Task 6 (`renders city name as text`), Task 7 (`renders results as text`).
2. **Open-Meteo error or malformed response** (HTTP 500, missing `hourly`). Expect the last cached forecast to stay on screen and nothing to crash. Tests: Task 3 (`parseForecast throws on missing hourly`), Task 4 (`loadForecast falls back to cache`).
3. **Late evening near the day boundary, and `null` rain probability**. Expect the hourly slots to cross midnight without `undefined` values, and `--` shown for null. Tests: Task 3 (`hours cross midnight`, `null rain chance kept as null`), Task 6 (`null rain renders --`).
4. **PC asleep overnight**, so the forecast is hours stale at wake. Expect a refresh within about 1 minute of waking. Test: Task 4 (`shouldRefresh detects wake gap`).
5. **Saved position off-screen after the monitor layout changes**. Expect the widget to come back onto the primary monitor. Test: Task 8 (`visible_on_any` tests).

---

## File Structure

```
.gitignore
README.md
package.json, tsconfig.json, vite.config.ts, vitest.config.ts
index.html                 widget entry
settings.html              city picker entry
demo.html                  mascot showcase (README GIF + benchmark page)
app-icon.svg               source for tauri icon
docs/images/legacy-cli.png old script screenshot (moved from weatherExample.png)
src/
  weather/types.ts         shared types
  weather/codes.ts         WMO code -> mood / icon / pt-BR text
  weather/parse.ts         Open-Meteo JSON -> Forecast
  weather/api.ts           URLs + fetch for forecast and geocoding
  store/settings.ts        city + lock persistence
  store/cache.ts           forecast cache
  app/refresh.ts           refresh timing + fetch-with-fallback
  app/format.ts            labels (temps, hours, weekdays, "atualizado há")
  mascot/scheduler.ts      cancellable random timers
  mascot/svg.ts            mascot SVG markup (port of v4)
  mascot/mascot.ts         mascot instance: moods, behaviour, cross-fade
  mascot/mascot.css
  ui/icons.ts              custom SVG weather icons
  ui/render.ts             widget DOM rendering
  ui/widget.ts             widget entry script (loop, events, drag)
  ui/widget.css
  ui/settings.ts           settings entry script
  ui/settings.css
  ui/demo.ts               demo entry script
  events.ts                event/command name constants
  **/*.test.ts             tests next to the code
src-tauri/
  tauri.conf.json, Cargo.toml, build.rs, capabilities/default.json
  src/main.rs, src/lib.rs  setup, tray, plugins, commands
  src/position.rs          off-screen check (+ unit tests)
  src/desktop.rs           Win+D watcher
benchmark/
  app.py, requirements.txt, measure.ps1, RESULTS.md
.github/workflows/ci.yml, release.yml
```

---

### Task 0: Prerequisites and repository

**Files:**
- Create: `.gitignore`
- Move: `weatherExample.png` -> `docs/images/legacy-cli.png`
- Delete: `weatherForecast.py`

- [ ] **Step 1: Install the toolchain (ask the owner before installing anything).** Rust and the MSVC build tools are missing on this machine. Commands:
  `winget install --id Rustlang.Rustup -e` and
  `winget install --id Microsoft.VisualStudio.2022.BuildTools -e --override "--quiet --wait --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended"`.
  Verify: in a new shell, `rustc --version` and `cargo --version` print versions.
- [ ] **Step 2: Link the folder to the existing repo without losing local files.**
  ```bash
  git init
  git remote add origin https://github.com/TheVino/Weather-Forecast.git
  git fetch origin
  git reset origin/main          # mixed: adopt history, keep working files
  git checkout -b widget
  ```
  Verify: `git log --oneline -1` shows the remote's last commit, and `git status` lists `docs/` and `weatherExample.png` as untracked.
- [ ] **Step 3: Write `.gitignore`** with `node_modules/`, `dist/`, `src-tauri/target/`, `src-tauri/gen/`, `.superpowers/`, `benchmark/.venv/`, `benchmark/build/`, `benchmark/dist/`, `*.spec`.
- [ ] **Step 4: Move the screenshot and delete the old script** (it holds the revoked key; history keeps it). `git mv` is not possible for the untracked PNG: use plain `mv`, then `git rm weatherForecast.py`.
- [ ] **Step 5: Commit**
  ```bash
  git add .gitignore docs/ && git commit -m "chore: prepare repo for desktop widget rewrite"
  ```

### Task 1: Tauri + Vite scaffold

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `index.html`, `settings.html`, `demo.html`, `src/events.ts`, `src-tauri/**`

**Interfaces:**
- Produces: `src/events.ts` constants, used by Tasks 6-9:
  `EVT_REFRESH = 'refresh-now'`, `EVT_CITY_CHANGED = 'city-changed'`, `EVT_LOCK_TOGGLED = 'lock-toggled'` (payload `boolean`),
  `CMD_SYNC_LOCK = 'sync_lock'` (args `{ locked: boolean }`), `CMD_OPEN_SETTINGS = 'open_settings'`.
- Produces: window labels `widget` and `settings`.

- [ ] **Step 1: Install deps.** `npm init -y`, then `npm i @tauri-apps/api` and `npm i -D vite typescript vitest jsdom @tauri-apps/cli`. Scripts: `dev: vite`, `build: tsc --noEmit && vite build`, `test: vitest run`, `tauri: tauri`.
- [ ] **Step 2: Init Tauri non-interactively.** `npx tauri init --ci --app-name "Weather Forecast" --window-title "Weather Forecast" --frontend-dist ../dist --dev-url http://localhost:1420 --before-dev-command "npm run dev" --before-build-command "npm run build"`.
- [ ] **Step 3: Vite multi-page config.** Dev server on port `1420` with `strictPort: true`. `build.rollupOptions.input` = `index.html`, `settings.html`, `demo.html`. `vitest.config.ts`: `environment: 'jsdom'`, `passWithNoTests: true`.
- [ ] **Step 4: Window config in `tauri.conf.json`.**
  - `widget`: url `index.html`, 360×300, `transparent: true`, `decorations: false`, `alwaysOnBottom: true`, `skipTaskbar: true`, `resizable: false`, `shadow: false`.
  - `settings`: url `settings.html`, title `Weather Forecast - Cidade`, 420×480, `visible: false`, `resizable: false`, `center: true`.

  Also set identifier, productName, version (Global Constraints) and `bundle.targets: ["nsis"]`. Capabilities for both windows: `core:default`, `core:window:allow-start-dragging`, `core:window:allow-show`, `core:window:allow-hide`, `core:window:allow-set-focus`, `core:event:default`. (Autostart is driven only from Rust in Task 8, so it needs no JS package or capability.)
- [ ] **Step 5: Placeholder pages.** Each HTML page loads its script from Task 6/7/5 (`src/ui/widget.ts`, `src/ui/settings.ts`, `src/ui/demo.ts`). Create those three files with a single `export {}` for now. Widget page CSS: `html, body { background: transparent; margin: 0 }`.
- [ ] **Step 6: Verify.** Run `npm run tauri dev`. Expected: a frameless, transparent 360×300 window with no taskbar entry and no errors in the console. Run `npm test`. Expected: exits 0.
- [ ] **Step 7: Commit** `feat: scaffold tauri app with widget and settings windows`.

### Task 2: Weather codes

**Files:**
- Create: `src/weather/types.ts`, `src/weather/codes.ts`, `src/weather/codes.test.ts`

**Interfaces:**
- Produces (`types.ts`):
  ```ts
  export type Mood = 'sol' | 'nublado' | 'chuva' | 'noite';
  export type IconId = 'clear-day' | 'clear-night' | 'partly-day' | 'partly-night' | 'cloudy'
    | 'fog' | 'drizzle' | 'rain' | 'storm' | 'snow';
  export interface City { name: string; region: string; country: string; lat: number; lon: number }
  export interface HourSlot { time: string; temp: number; rainChance: number | null; code: number; isDay: boolean }
  export interface DaySummary { date: string; max: number; min: number; rainChance: number | null; code: number }
  export interface Forecast {
    fetchedAt: number;
    current: { time: string; temp: number; feelsLike: number; humidity: number; wind: number; code: number; isDay: boolean };
    today: { max: number; min: number; rainChance: number | null };
    hours: HourSlot[];   // up to 8 slots, 2 h apart
    days: DaySummary[];  // up to 6 days after today
  }
  ```
- Produces (`codes.ts`): `moodFor(code: number, isDay: boolean): Mood`, `iconFor(code: number, isDay: boolean): IconId`, `describe(code: number): string`.

- [ ] **Step 1: Write failing tests** (`codes.test.ts`):
  - `moodFor`: `(0,true)->'sol'`, `(1,false)->'noite'`, `(3,true)->'nublado'`, `(45,false)->'noite'`, `(61,false)->'chuva'`, `(81,true)->'chuva'`, `(95,true)->'chuva'`, `(73,true)->'nublado'`, `(999,true)->'nublado'`.
  - `iconFor`: `(0,false)->'clear-night'`, `(2,true)->'partly-day'`, `(3,true)->'cloudy'`, `(48,true)->'fog'`, `(53,true)->'drizzle'`, `(63,true)->'rain'`, `(82,true)->'rain'`, `(96,true)->'storm'`, `(75,true)->'snow'`, `(999,true)->'cloudy'`.
  - `describe`: `0->'Céu limpo'`, `3->'Nublado'`, `61->'Chuva'`, `95->'Trovoadas'`, `999->'Nublado'`.
- [ ] **Step 2: Run** `npx vitest run src/weather/codes.test.ts`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement `codes.ts`.** The mood table comes from the spec ("Weather -> mood mapping"). Icons: 0 clear; 1-2 partly; 3 cloudy; 45/48 fog; 51-57 drizzle; 61-67 and 80-82 rain; 95-99 storm; 71-77 and 85-86 snow; anything else cloudy. Texts: 0 `Céu limpo`, 1 `Poucas nuvens`, 2 `Parcialmente nublado`, 3 `Nublado`, 45/48 `Neblina`, 51-57 `Garoa`, 61-65 `Chuva`, 66-67 `Chuva congelante`, 80-82 `Pancadas de chuva`, 95 `Trovoadas`, 96-99 `Trovoadas com granizo`, 71-77/85-86 `Neve`, anything else `Nublado`.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit** `feat: map WMO weather codes to mood, icon and text`.

### Task 3: Forecast parsing and API

**Files:**
- Create: `src/weather/parse.ts`, `src/weather/parse.test.ts`, `src/weather/api.ts`, `src/weather/api.test.ts`

**Interfaces:**
- Consumes: types from Task 2.
- Produces: `parseForecast(raw: unknown, fetchedAt: number): Forecast` (throws `Error('invalid forecast')`), `forecastUrl(lat: number, lon: number): string`, `fetchForecast(city: City, fetchFn?: typeof fetch): Promise<Forecast>`, `searchCities(query: string, fetchFn?: typeof fetch): Promise<City[]>`.

- [ ] **Step 1: Write failing tests.** In `parse.test.ts`, add a local helper `makeRaw({ currentTime, start, hours })` that builds an Open-Meteo-shaped object: hourly arrays of `hours` entries starting at local time `start`, plus 7 daily entries. Tests:
  - `hours start after current hour, 2 h apart, max 8`: `currentTime '2026-12-22T14:45'` gives hour times `['2026-12-22T15:00','2026-12-22T17:00', ...]`, 8 entries.
  - `hours cross midnight`: `currentTime '2026-12-22T23:30'` gives a first slot of `'2026-12-23T00:00'`, and every slot has a numeric `temp`.
  - `fewer hours at the end of data`: when only 5 hourly entries remain after the current hour, `hours.length === 3` and there are no `undefined` fields.
  - `null rain chance kept as null`: `precipitation_probability[i] = null` gives `rainChance === null`.
  - `today and days`: `today.max` comes from `daily.temperature_2m_max[0]`, and `days` holds daily indexes 1..6 (6 entries).
  - `parseForecast throws on missing hourly`: `expect(() => parseForecast({ current: {...}, daily: {...} }, 0)).toThrow('invalid forecast')`.

  In `api.test.ts`, with a fake `fetchFn` (`vi.fn()` resolving `{ ok, json }`):
  - `forecastUrl` contains `latitude=-22.9`, `longitude=-43.2`, `timezone=auto`, `forecast_days=7`, `current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,is_day,wind_speed_10m`, `hourly=temperature_2m,precipitation_probability,weather_code,is_day`, `daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max`.
  - `fetchForecast rejects on HTTP error`: `ok: false` rejects.
  - `searchCities encodes`: `'São Paulo'` gives a URL containing `name=S%C3%A3o%20Paulo`, `count=8` and `language=pt`.
  - `searchCities short query`: `' a '` resolves `[]` without calling `fetchFn`.
  - `searchCities maps fields`: `{ results: [{ name:'Rio de Janeiro', admin1:'Rio de Janeiro', country:'Brasil', latitude:-22.9, longitude:-43.2 }] }` gives a `City`. A response without `results` gives `[]`.
- [ ] **Step 2: Run** `npx vitest run src/weather`. Expected: FAIL.
- [ ] **Step 3: Implement.** In `parseForecast`, take the hour floor of `current.time` (`YYYY-MM-DDTHH:00`), find its index in `hourly.time`, and start at index+1 with step 2. Missing `current`, `hourly` or `daily` arrays throws. In `searchCities`, trim, return `[]` under 2 chars, map `admin1 -> region` and `country` (both `?? ''`), and reject on `!ok`.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit** `feat: fetch and parse Open-Meteo forecast and city search`.

### Task 4: Persistence, refresh timing, labels

**Files:**
- Create: `src/store/settings.ts`, `src/store/cache.ts`, `src/app/refresh.ts`, `src/app/format.ts`, plus `src/store/store.test.ts`, `src/app/refresh.test.ts`, `src/app/format.test.ts`

**Interfaces:**
- Consumes: `City`, `Forecast`, `fetchForecast`.
- Produces:
  - `settings.ts`: `loadCity(): City | null`, `saveCity(c: City): void`, `loadLock(): boolean`, `saveLock(v: boolean): void`. Keys `wf.city`, `wf.lock`. Corrupt JSON reads as `null`/`false`.
  - `cache.ts`: `saveCache(city: City, f: Forecast): void`, `loadCache(city: City): Forecast | null`. Key `wf.cache`; stores `{ key: \`${lat},${lon}\`, forecast }`; returns `null` when the key differs or the JSON is corrupt.
  - `refresh.ts`: `REFRESH_MS = 900_000`, `TICK_MS = 60_000`, `shouldRefresh(now: number, lastFetchAt: number | null, lastTickAt: number): boolean`, `loadForecast(city: City, deps?: { fetchForecast?, now?: () => number }): Promise<{ forecast: Forecast | null; stale: boolean }>`.
  - `format.ts`: `tempLabel(n: number): string`, `rainLabel(n: number | null): string`, `hourLabel(iso: string): string`, `weekdayLabel(date: string): string`, `relativeUpdated(fetchedAt: number, now: number): string`.

- [ ] **Step 1: Write failing tests.**
  - store: save/load round-trip for city, lock and cache. `loadCache` for a different city gives `null`. Garbage in `localStorage['wf.city']` gives `null`.
  - refresh: `shouldRefresh(now, null, now) === true`. Fetched 14 min ago with the last tick 1 min ago gives `false`; fetched 15 min ago gives `true`.
  - `shouldRefresh detects wake gap`: fetched 5 min ago with the last tick 3 min ago gives `true`.
  - `loadForecast` success: returns `{ stale: false }` and the cache now holds it.
  - `loadForecast falls back to cache`: when the fetch rejects with a cache present, returns the cached forecast with `stale: true`. When the fetch rejects with no cache, returns `{ forecast: null, stale: true }`.
  - format: `tempLabel(24.6)='25°'`, `tempLabel(-0.2)='0°'`, `rainLabel(null)='--'`, `rainLabel(70)='70%'`, `hourLabel('2026-12-22T15:00')='15h'`, `weekdayLabel('2026-12-23')='Qua'`, `weekdayLabel('2026-12-27')='Dom'`.
  - `relativeUpdated`: 30 s gives `'atualizado agora'`, 5 min gives `'atualizado há 5 min'`, 2 h gives `'atualizado há 2 h'`, 1 day gives `'atualizado há 1 dia'`, 3 days gives `'atualizado há 3 dias'`.
- [ ] **Step 2: Run** `npx vitest run src/store src/app`. Expected: FAIL.
- [ ] **Step 3: Implement.** The wake gap is `now - lastTickAt > 2 * TICK_MS`. `weekdayLabel` builds `new Date(y, m-1, d)` (local, no UTC shift) and indexes `['Dom','Seg','Ter','Qua','Qui','Sex','Sáb']`. `tempLabel` must not print `-0°`.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit** `feat: persist city and forecast cache, add refresh timing and labels`.

### Task 5: Mascot port

**Files:**
- Create: `src/mascot/scheduler.ts`, `src/mascot/svg.ts`, `src/mascot/mascot.ts`, `src/mascot/mascot.css`, `src/mascot/mascot.test.ts`, `src/ui/demo.ts`, `demo.html` (content)

**Interfaces:**
- Consumes: `Mood`.
- Produces:
  - `class Scheduler { constructor(rand?: () => number); later(minMs: number, maxMs: number, fn: () => void): void; every(minMs: number, maxMs: number, fn: () => void): void; cancelAll(): void }`. After `cancelAll()`, new calls are no-ops.
  - `svgFor(mood: Mood, uid: string): string`. Every `id`/`url(#...)` gets `uid` as a suffix, so two instances can coexist during a cross-fade without gradient id clashes.
  - `interface Mascot { readonly mood: Mood | null; setMood(m: Mood): void; stop(): void }` and `createMascot(host: HTMLElement): Mascot`.

- [ ] **Step 1: Write failing tests** (`mascot.test.ts`, with `vi.useFakeTimers()` and a stub `Element.prototype.animate = () => ({ onfinish: null })`):
  - `every fires repeatedly with random delays`: `rand = () => 0.5`, `every(100, 300, fn)`; advancing 1000 ms gives `fn` called 5 times.
  - `cancelAll stops everything`: after `cancelAll()`, advancing 10 s gives no calls, and `vi.getTimerCount() === 0`.
  - `setMood cross-fades and cleans up`: `setMood('chuva')`, then `setMood('sol')`; after 400 ms the host holds exactly 1 `svg`, and `mascot.mood === 'sol'`.
  - `same mood is a no-op`: calling `setMood('sol')` twice does not replace the `svg` element.
  - `stop clears timers and DOM`: after `stop()`, `vi.getTimerCount() === 0`, the host has no `svg`, and a later `setMood('noite')` renders again.
- [ ] **Step 2: Run** `npx vitest run src/mascot`. Expected: FAIL.
- [ ] **Step 3: Implement.** Port `nuvem-v4.html` faithfully: the same SVG, gradients, moods, brows, lids, mouths and per-mood reactions, mouse follow, rain, stars and z. Then:
  - Every `setTimeout` goes through the instance's `Scheduler`.
  - One `Scheduler` per mood layer. On mood change, add the new layer at opacity 0, fade it in over 400 ms while the old one fades out, then `cancelAll()` and remove the old layer. Use plain `setTimeout` for that removal.
  - Feature-check `Element.animate` before using it.
  - CSS from v4 goes to `mascot.css`.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Demo page.** `demo.ts` renders 4 mascots (one per mood) in a grid on a neutral background, like v4. Verify: `npx vite` and open `http://localhost:1420/demo.html`. It must look and behave like v4 (side by side with the v4 file). Show the owner if in doubt.
- [ ] **Step 6: Commit** `feat: port Nuvenzinha mascot with random behaviour and mood cross-fade`.

### Task 6: Widget UI

**Files:**
- Create: `src/ui/icons.ts`, `src/ui/render.ts`, `src/ui/render.test.ts`, `src/ui/widget.css`
- Modify: `src/ui/widget.ts`, `index.html`

**Interfaces:**
- Consumes: everything from Tasks 2-5, plus `events.ts`.
- Produces: `iconSvg(id: IconId): string` (viewBox `0 0 32 32`, the mascot's soft palette, no emoji) and `renderWidget(root: HTMLElement, view: { city: City | null; forecast: Forecast | null; stale: boolean; now: number }): void`. The mascot host element (`#mascot`) is created once by `widget.ts`; `renderWidget` never touches it.

- [ ] **Step 1: Write failing tests** (`render.test.ts`, using a fixture `Forecast` built in the test):
  - `renders 8 hour slots and 6 days`: `.hour` count 8, `.day` count 6, and the first `.day` shows `Qua` for `2026-12-23`.
  - `null rain renders --`.
  - `renders city name as text`: a city named `<img src=x onerror=alert(1)>` leaves `root.querySelector('img') === null`, and `textContent` contains the raw string.
  - `no city`: shows `Escolha uma cidade no ícone da bandeja`.
  - `no forecast yet`: city set, forecast `null` shows `Sem conexão. Tentando de novo...`.
  - `shows updated label`: contains `atualizado há 5 min` for `fetchedAt = now - 5 min`.
- [ ] **Step 2: Run** `npx vitest run src/ui`. Expected: FAIL.
- [ ] **Step 3: Implement `icons.ts` and `render.ts`.** Follow the layout in the spec sketch:
  - Header: mascot on the left. On the right: big temp, `describe()`, city name, `Sensação 27° · Umidade 82% · Vento 18 km/h`, `Máx 30° Mín 22° · Chuva 70%`, updated label.
  - Hourly strip: label, icon, temp, rain.
  - Days row: weekday, icon, max/min.
  - Styling in `widget.css`: a soft translucent rounded panel that matches the mascot. Tune the window size in `tauri.conf.json` to fit.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Implement `widget.ts`** (glue, no new logic):
  - Create the mascot, read the city and the cache, render.
  - Tick every `TICK_MS`. When `shouldRefresh` is true, call `loadForecast` then render, and `mascot.setMood(moodFor(current.code, current.isDay))`.
  - On the `online` event, force a refresh.
  - On `visibilitychange`: hidden calls `mascot.stop()`; visible calls `setMood(lastMood)` and runs a tick.
  - On `EVT_REFRESH`, force a refresh. On `EVT_CITY_CHANGED`, re-read the city and force a refresh.
  - Drag: set `data-tauri-drag-region` on the panel root when unlocked, and remove it when locked.
  - On start, invoke `CMD_SYNC_LOCK` with `loadLock()`. On `EVT_LOCK_TOGGLED`, call `saveLock` and update the drag region.
  - No city on start: invoke `CMD_OPEN_SETTINGS`.
- [ ] **Step 6: Verify** with `npm run tauri dev` and a city saved manually (`localStorage.setItem('wf.city', ...)` in devtools, or after Task 7). Expected: real data, a mascot mood that matches the current weather, and a draggable widget.
- [ ] **Step 7: Commit** `feat: render widget with current, hourly and daily forecast`.

### Task 7: Settings window (city picker)

**Files:**
- Create: `src/ui/settings.css`, `src/ui/settings.test.ts`
- Modify: `src/ui/settings.ts`, `settings.html`

**Interfaces:**
- Consumes: `searchCities`, `saveCity`, `loadCity`, `EVT_CITY_CHANGED`.
- Produces: `renderResults(list: HTMLElement, cities: City[], onPick: (c: City) => void): void`.

- [ ] **Step 1: Write failing tests:**
  - `renders results as text`: a city named `<b>x</b>` leaves `list.querySelector('b') === null`, and the item text is `"<b>x</b>, Região, País"`.
  - `click picks city`: clicking the 2nd item calls `onPick` with the 2nd city.
  - `empty shows message`: `[]` renders `Nenhuma cidade encontrada`.
- [ ] **Step 2: Run** `npx vitest run src/ui/settings.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Page: the title `Escolha sua cidade`, the current city (if any), a search input (autofocus), and the results list. Debounce input by 300 ms. A fetch error shows `Sem conexão. Tente de novo.` Picking a city calls `saveCity`, emits `EVT_CITY_CHANGED`, then `getCurrentWindow().hide()`. Items are buttons, so the list is keyboard-reachable.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit** `feat: add city picker window`.

### Task 8: Rust shell (tray, plugins, position)

**Files:**
- Modify: `src-tauri/src/lib.rs`, `src-tauri/Cargo.toml`
- Create: `src-tauri/src/position.rs`

**Interfaces:**
- Consumes: event and command names from `events.ts` (must match exactly), window labels `widget` and `settings`.
- Produces: commands `sync_lock(locked: bool)` and `open_settings()`. Emits `refresh-now`, `lock-toggled` (bool) and listens for nothing. Also `pub fn visible_on_any(pos: (i32, i32), size: (u32, u32), monitors: &[(i32, i32, u32, u32)]) -> bool`.

- [ ] **Step 1: Write failing Rust tests** in `position.rs` (`#[cfg(test)]`). True means at least a 50×50 px overlap with some monitor.
  - inside the primary monitor gives `true`
  - fully right of a single 1920×1080 monitor (`(2500, 100)`) gives `false`
  - on a second monitor at negative x (`(-1500, 200)` with monitors `[(0,0,1920,1080), (-1920,0,1920,1080)]`) gives `true`
  - only 10 px overlapping gives `false`
- [ ] **Step 2: Run** `cargo test --manifest-path src-tauri/Cargo.toml`. Expected: FAIL.
- [ ] **Step 3: Implement `visible_on_any`.** Run the tests. Expected: PASS.
- [ ] **Step 4: Wire `lib.rs`:**
  - Plugins: `single_instance` (the second launch does nothing), `autostart`, `window_state` (position only, `StateFlags::POSITION`, settings window denylisted).
  - On setup, if `!visible_on_any(...)` for the widget, center it on the primary monitor.
  - Tray menu, Portuguese labels in this order: `Atualizar agora` (emit `refresh-now`), `Trocar cidade` (show + focus `settings`), `Travar posição` (CheckMenuItem, emits `lock-toggled` with the new state), `Iniciar com o Windows` (CheckMenuItem; initial = `autolaunch().is_enabled()`; toggles enable/disable), separator, `Sair` (`app.exit(0)`).
  - Tooltip `Weather Forecast`.
  - `sync_lock` sets the check state. `open_settings` shows and focuses `settings`.
  - Settings `CloseRequested` calls `prevent_close()` + `hide()`.
- [ ] **Step 5: App icon.** Create `app-icon.svg` from the sun-mood mascot (static, no script), then `npx tauri icon app-icon.svg` (if SVG is rejected, export a 1024 px PNG from the browser first).
- [ ] **Step 6: Verify** `npm run tauri dev`:
  - every tray item works, and the lock persists across restarts
  - autostart toggles (`Get-ItemProperty HKCU:\Software\Microsoft\Windows\CurrentVersion\Run` shows or hides the entry)
  - a second `npm run tauri dev` instance exits
  - the position persists across restarts
  - closing the settings window and reopening it from the tray works
  - first run with empty storage opens settings
- [ ] **Step 7: Commit** `feat: add tray menu, autostart, single instance and position restore`.

### Task 9: Win+D auto-restore

**Files:**
- Create: `src-tauri/src/desktop.rs`
- Modify: `src-tauri/src/lib.rs`, `src-tauri/Cargo.toml` (`windows` crate only if outcome B)

This is OS behaviour, so the checks are manual. The spec's decision: restore automatically, no WorkerW reparenting, never steal focus.

- [ ] **Step 1: Spike.** Add a temporary thread that logs every 500 ms: `is_visible()`, `is_minimized()`, and the foreground window's class name (`GetForegroundWindow` + `GetClassNameW`). Press Win+D, click the desktop, then press Win+D again. Write down which case occurs:
  - **A**: the widget becomes minimized or hidden.
  - **B**: it stays "visible" but is covered, with the foreground class `WorkerW` or `Progman`.
- [ ] **Step 2: Implement the watcher in `desktop.rs`** (a thread polling every 500 ms; remove the spike logging):
  - Case A: if minimized, call `unminimize()`; if not visible, call `show()`; then `set_always_on_bottom(true)`.
  - Case B: when the foreground class is `WorkerW` or `Progman`, call `set_always_on_bottom(false)` + `set_always_on_top(true)`. When the foreground changes to anything else, switch back to bottom.
  - Never call `set_focus`.
- [ ] **Step 3: Verify manually.**
  - Win+D 5 times: the widget is visible within 1 s each time.
  - Open Notepad and type: the widget goes behind it and typing is never interrupted.
  - Task Manager: CPU stays near 0% with the watcher running.
- [ ] **Step 4: Commit** `feat: restore widget after show-desktop`. Name the observed case in the body.

### Task 10: Benchmark and acceptance gate

**Files:**
- Create: `benchmark/app.py`, `benchmark/requirements.txt`, `benchmark/measure.ps1`, `benchmark/RESULTS.md`

- [ ] **Step 1: Python comparison app.** `app.py` opens a 360×300 frameless pywebview window loading `../dist/demo.html` (bundled via `--add-data`). `requirements.txt`: `pywebview`, `pyinstaller`. Build:
  ```bash
  python -m venv benchmark/.venv && benchmark/.venv/Scripts/pip install -r benchmark/requirements.txt
  npm run build && benchmark/.venv/Scripts/pyinstaller --onefile --noconsole --add-data "dist;dist" benchmark/app.py --distpath benchmark/dist
  ```
- [ ] **Step 2: `measure.ps1 -Exe <path>`.** Start the exe and record the time until `MainWindowHandle -ne 0` (cold start). After 60 s, sum `WorkingSet64` **over the whole process tree**: find children recursively via `Get-CimInstance Win32_Process` `ParentProcessId`. The tree includes the `msedgewebview2.exe` processes, where most of the RAM lives for both stacks. Print start ms and tree MB, then stop the tree.
- [ ] **Step 3: Measure.** Run `npm run tauri build`. Measure the Tauri NSIS installer size against the PyInstaller exe size, and run `measure.ps1` 3 times on each (installed Tauri app vs `benchmark/dist/app.exe`). Write a table of medians in `RESULTS.md`, with the machine, the date and the method. Be honest: the Tauri app shows the full widget while Python shows only the demo page, so the comparison favours Python.
- [ ] **Step 4: Acceptance gate.** Leave the installed Tauri app idle for 1 h, then measure the tree RAM and the CPU in Task Manager. Pass: under 100 MB and about 0% CPU. If the WebView2 child processes alone exceed 100 MB (a platform floor, not our code), stop and report the numbers to the owner instead of tuning further. If our own process is the cause, fix it before release.
- [ ] **Step 5: Sleep check.** Put the PC to sleep for at least 20 min, then wake it. Within about 1 min the widget refreshes ("atualizado agora") and the mascot is animating.
- [ ] **Step 6: Commit** `docs: add Tauri vs Python benchmark and results`.

### Task 11: README, CI, release

**Files:**
- Create: `README.md` (replace), `.github/workflows/ci.yml`, `.github/workflows/release.yml`, `docs/images/*` (screenshots, GIF)

- [ ] **Step 1: CI workflow.** `ci.yml` runs on push and pull_request, `windows-latest`: setup-node 24, `npm ci`, `npm test`, `dtolnay/rust-toolchain@stable`, `cargo test --manifest-path src-tauri/Cargo.toml`.
- [ ] **Step 2: Release workflow.** `release.yml` runs on tags `v*`, `windows-latest`, `permissions: contents: write`: node + rust + `swatinem/rust-cache`, `npm ci`, then `tauri-apps/tauri-action@v0` with `tagName: ${{ github.ref_name }}`, `releaseName: Weather Forecast ${{ github.ref_name }}`, `releaseDraft: true`.
- [ ] **Step 3: Images.** Screenshot of the widget on the desktop, plus a GIF of `demo.html` (4 moods animating). Store them in `docs/images/`.
- [ ] **Step 4: README (English, no emoji).** Sections:
  - title + GIF
  - what it does
  - download/install, with the unsigned SmartScreen note ("More info" -> "Run anyway")
  - build from source (Node 24, Rust, MSVC build tools; `npm ci`, `npm run tauri dev`)
  - **From a 28-line Python script to a desktop app**: the legacy screenshot `docs/images/legacy-cli.png` and the story
  - **Why Tauri instead of Python**: the decision table from the spec, plus the measured table from `benchmark/RESULTS.md`, with the method
  - why Open-Meteo (no key, hourly + 16 days, no secrets in the repo)
  - the mascot's random behaviour, briefly
  - project structure
  - license (keep the repo's existing one if any; otherwise ask the owner)
- [ ] **Step 5: Final check.** `npm test` and `cargo test` pass, `npm run tauri build` succeeds, and `git grep -nP "[\x{1F300}-\x{1FAFF}\x{2600}-\x{27BF}]"` returns nothing (no emoji).
- [ ] **Step 6: Commit** `docs: rewrite README for the desktop widget, add CI and release workflows`.
- [ ] **Step 7: Ask the owner** before pushing the `widget` branch and opening a PR into `main`.
