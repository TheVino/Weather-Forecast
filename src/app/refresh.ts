import type { City, Forecast } from '../weather/types';
import { fetchForecast as realFetch } from '../weather/api';
import { loadCache, saveCache } from '../store/cache';

export const REFRESH_MS = 900_000;
export const TICK_MS = 60_000;

export function shouldRefresh(now: number, lastFetchAt: number | null, lastTickAt: number): boolean {
  if (lastFetchAt === null) return true;
  if (now < lastFetchAt) return true; // clock moved backwards
  if (now - lastTickAt > 2 * TICK_MS) return true; // wake from sleep
  return now - lastFetchAt >= REFRESH_MS;
}

export async function loadForecast(
  city: City,
  deps: { fetchForecast?: (c: City) => Promise<Forecast> } = {},
): Promise<{ forecast: Forecast | null; stale: boolean }> {
  const fetchFc = deps.fetchForecast ?? realFetch;
  try {
    const forecast = await fetchFc(city);
    saveCache(city, forecast);
    return { forecast, stale: false };
  } catch {
    return { forecast: loadCache(city), stale: true };
  }
}
