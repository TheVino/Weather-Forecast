import type { City, Forecast } from '../weather/types';

const KEY = 'wf.cache';
const keyOf = (c: City) => `${c.lat},${c.lon}`;

export function saveCache(city: City, f: Forecast): void {
  localStorage.setItem(KEY, JSON.stringify({ key: keyOf(city), forecast: f }));
}

export function loadCache(city: City): Forecast | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === null) return null;
    const v = JSON.parse(raw) as { key?: string; forecast?: Forecast } | null;
    const f = v?.forecast;
    const ok = !!f && !!f.current && Array.isArray(f.hours) && Array.isArray(f.days);
    return v && v.key === keyOf(city) && ok ? f! : null;
  } catch {
    return null;
  }
}
