import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import './theme.css';
import '../mascot/mascot.css';
import './widget.css';
import { createMascot } from '../mascot/mascot';
import { moodFor } from '../weather/codes';
import type { City, Forecast, Mood } from '../weather/types';
import { coalesce } from '../app/coalesce';
import { TICK_MS, loadForecast, shouldRefresh } from '../app/refresh';
import { loadLock, loadCity, saveLock } from '../store/settings';
import { loadCache } from '../store/cache';
import { CMD_OPEN_SETTINGS, CMD_SHOW_MENU, CMD_SYNC_LOCK, EVT_CITY_CHANGED, EVT_LOCK_TOGGLED, EVT_REFRESH } from '../events';
import { renderWidget } from './render';

const call = (cmd: string, args?: Record<string, unknown>) => invoke(cmd, args).catch(() => {}); // best effort: the UI works without the Rust side

const panel = document.createElement('div');
panel.className = 'wf-panel';
const host = document.createElement('div');
host.id = 'mascot';
host.className = 'wf-mascot';
const content = document.createElement('div');
content.className = 'wf-content';
panel.append(host, content);
document.getElementById('app')!.appendChild(panel);

const mascot = createMascot(host);
let city: City | null = loadCity();
let forecast: Forecast | null = city ? loadCache(city) : null;
let stale = false;
let lastFetchAt: number | null = forecast?.fetchedAt ?? null;
let lastTickAt = Date.now();
let lastMood: Mood | null = null;

function paint(): void {
  renderWidget(content, { city, forecast, stale, now: Date.now() });
  if (forecast) {
    lastMood = moodFor(forecast.current.code, forecast.current.isDay);
    if (!document.hidden) mascot.setMood(lastMood); // hidden: visibilitychange restores it
  }
}

const refresh = coalesce(async () => {
  if (!city) return;
  const target = city;
  const r = await loadForecast(target);
  if (target !== city) return; // city changed while fetching; a queued follow-up refetches
  forecast = r.forecast;
  stale = r.stale;
  if (!r.stale) lastFetchAt = Date.now();
  paint();
});

async function tick(force = false): Promise<void> {
  const now = Date.now();
  const due = force || shouldRefresh(now, lastFetchAt, lastTickAt);
  lastTickAt = now;
  if (due) await refresh();
  else paint(); // keeps the updated label fresh
}

function setLocked(locked: boolean): void {
  if (locked) panel.removeAttribute('data-tauri-drag-region');
  else panel.setAttribute('data-tauri-drag-region', 'deep'); // bare attribute is self-only: children would not drag
}

setLocked(loadLock());
call(CMD_SYNC_LOCK, { locked: loadLock() });
if (!city) call(CMD_OPEN_SETTINGS);
// Loop and listeners come first: a throwing first paint must not leave the widget dead.
setInterval(() => void tick(), TICK_MS);

window.addEventListener('online', () => void tick(true));
// Replace WebView2's browser menu (Reload would restart the page) with the tray menu.
document.addEventListener('contextmenu', e => {
  e.preventDefault();
  call(CMD_SHOW_MENU);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) mascot.stop();
  else {
    if (lastMood) mascot.setMood(lastMood);
    void tick();
  }
});

void listen(EVT_REFRESH, () => void tick(true));
void listen(EVT_CITY_CHANGED, () => {
  city = loadCity();
  forecast = city ? loadCache(city) : null;
  stale = false;
  lastFetchAt = null;
  paint();
  void tick(true);
});
void listen<boolean>(EVT_LOCK_TOGGLED, e => {
  saveLock(e.payload);
  setLocked(e.payload);
});

try { paint(); } catch (e) { console.error('first paint failed', e); }
void tick(true);
