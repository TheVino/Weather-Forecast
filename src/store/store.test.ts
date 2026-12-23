import { beforeEach, describe, expect, it } from 'vitest';
import { loadCity, saveCity, loadLock, saveLock } from './settings';
import { loadCache, saveCache } from './cache';
import type { City, Forecast } from '../weather/types';

const city: City = { name: 'Sao Paulo', region: 'SP', country: 'BR', lat: -23.5, lon: -46.6 };
const other: City = { ...city, lat: 1, lon: 2 };
const fc = { fetchedAt: 1, current: {}, today: {}, hours: [], days: [] } as unknown as Forecast;

beforeEach(() => localStorage.clear());

describe('store', () => {
  it('round-trips city', () => {
    expect(loadCity()).toBeNull();
    saveCity(city);
    expect(loadCity()).toEqual(city);
  });
  it('round-trips lock', () => {
    expect(loadLock()).toBe(false);
    saveLock(true);
    expect(loadLock()).toBe(true);
  });
  it('round-trips cache and rejects other city', () => {
    saveCache(city, fc);
    expect(loadCache(city)).toEqual(fc);
    expect(loadCache(other)).toBeNull();
  });
  it('rejects a cached forecast with the wrong shape', () => {
    for (const forecast of [{}, { ...fc, current: undefined }, { ...fc, hours: 'x' }, { ...fc, days: null }]) {
      localStorage.setItem('wf.cache', JSON.stringify({ key: `${city.lat},${city.lon}`, forecast }));
      expect(loadCache(city)).toBeNull();
    }
  });
  it('reads corrupt JSON as defaults', () => {
    localStorage.setItem('wf.city', '{garbage');
    localStorage.setItem('wf.lock', '{garbage');
    localStorage.setItem('wf.cache', '{garbage');
    expect(loadCity()).toBeNull();
    expect(loadLock()).toBe(false);
    expect(loadCache(city)).toBeNull();
  });
});
