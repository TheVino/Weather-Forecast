import { beforeEach, describe, expect, it } from 'vitest';
import { shouldRefresh, loadForecast } from './refresh';
import { loadCache, saveCache } from '../store/cache';
import type { City, Forecast } from '../weather/types';

const MIN = 60_000;
const city: City = { name: 'X', region: 'Y', country: 'Z', lat: 1, lon: 2 };
const fc = { fetchedAt: 5, current: {}, today: {}, hours: [], days: [] } as unknown as Forecast;

beforeEach(() => localStorage.clear());

describe('shouldRefresh', () => {
  const now = 100 * MIN;
  it('refreshes when never fetched', () => expect(shouldRefresh(now, null, now)).toBe(true));
  it('waits before 15 min', () => expect(shouldRefresh(now, now - 14 * MIN, now - MIN)).toBe(false));
  it('refreshes at 15 min', () => expect(shouldRefresh(now, now - 15 * MIN, now - MIN)).toBe(true));
  it('refreshes when the clock moved backwards', () => expect(shouldRefresh(now, now + MIN, now - MIN)).toBe(true));
  it('detects wake gap', () => expect(shouldRefresh(now, now - 5 * MIN, now - 3 * MIN)).toBe(true));
});

describe('loadForecast', () => {
  it('returns fresh and caches', async () => {
    const r = await loadForecast(city, { fetchForecast: async () => fc });
    expect(r).toEqual({ forecast: fc, stale: false });
    expect(loadCache(city)).toEqual(fc);
  });
  it('falls back to cache', async () => {
    saveCache(city, fc);
    const r = await loadForecast(city, { fetchForecast: async () => { throw new Error('x'); } });
    expect(r).toEqual({ forecast: fc, stale: true });
  });
  it('returns null without cache', async () => {
    const r = await loadForecast(city, { fetchForecast: async () => { throw new Error('x'); } });
    expect(r).toEqual({ forecast: null, stale: true });
  });
});
