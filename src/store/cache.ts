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
    return v && v.key === keyOf(city) && v.forecast ? v.forecast : null;
  } catch {
    return null;
  }
}
