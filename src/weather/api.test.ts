import { describe, it, expect, vi } from 'vitest';
import { forecastUrl, fetchForecast, searchCities } from './api';
import type { City } from './types';

const city: City = { name: 'Rio', region: '', country: '', lat: -22.9, lon: -43.2 };
const fake = (ok: boolean, body: unknown = {}) => vi.fn().mockResolvedValue({ ok, json: async () => body }) as unknown as typeof fetch;

describe('forecastUrl', () => {
  it('contains required params', () => {
    const u = forecastUrl(-22.9, -43.2);
    for (const p of [
      'latitude=-22.9', 'longitude=-43.2', 'timezone=auto', 'forecast_days=7',
      'current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,is_day,wind_speed_10m',
      'hourly=temperature_2m,precipitation_probability,weather_code,is_day',
      'daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
    ]) expect(u).toContain(p);
  });
});

describe('fetchForecast', () => {
  it('rejects on HTTP error', async () => {
    await expect(fetchForecast(city, fake(false))).rejects.toThrow();
  });
});

describe('timeouts', () => {
  const signalOf = (f: typeof fetch) => ((f as unknown as ReturnType<typeof vi.fn>).mock.calls[0][1] as RequestInit | undefined)?.signal;
  it('fetchForecast passes an abort signal', async () => {
    const f = fake(true, {});
    await fetchForecast(city, f).catch(() => {});
    expect(signalOf(f)).toBeInstanceOf(AbortSignal);
  });
  it('searchCities passes an abort signal', async () => {
    const f = fake(true, {});
    await searchCities('Rio', 'pt', f);
    expect(signalOf(f)).toBeInstanceOf(AbortSignal);
  });
});

describe('searchCities', () => {
  it('encodes the query', async () => {
    const f = fake(true, {});
    await searchCities('São Paulo', 'pt', f);
    const url = (f as unknown as ReturnType<typeof vi.fn>).mock.calls[0][0] as string;
    expect(url).toContain('name=S%C3%A3o%20Paulo');
    expect(url).toContain('count=8');
    expect(url).toContain('language=pt');
  });

  it('search language follows the argument', async () => {
    const f = fake(true, {});
    await searchCities('Porto', 'en', f);
    const url = (f as unknown as ReturnType<typeof vi.fn>).mock.calls[0][0] as string;
    expect(url).toContain('language=en');
  });

  it('short query skips fetch', async () => {
    const f = fake(true, {});
    expect(await searchCities(' a ', 'pt', f)).toEqual([]);
    expect(f).not.toHaveBeenCalled();
  });

  it('maps fields', async () => {
    const f = fake(true, { results: [{ name: 'Rio de Janeiro', admin1: 'Rio de Janeiro', country: 'Brasil', latitude: -22.9, longitude: -43.2 }] });
    expect(await searchCities('rio', 'pt', f)).toEqual([{ name: 'Rio de Janeiro', region: 'Rio de Janeiro', country: 'Brasil', lat: -22.9, lon: -43.2 }]);
    expect(await searchCities('rio', 'pt', fake(true, {}))).toEqual([]);
  });

  it('rejects on HTTP error', async () => {
    await expect(searchCities('rio', 'pt', fake(false))).rejects.toThrow();
  });
});
