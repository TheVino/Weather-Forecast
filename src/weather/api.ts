import type { Lang } from '../i18n';
import { parseForecast } from './parse';
import type { City, Forecast } from './types';

export function forecastUrl(lat: number, lon: number): string {
  return 'https://api.open-meteo.com/v1/forecast'
    + `?latitude=${lat}&longitude=${lon}`
    + '&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,is_day,wind_speed_10m'
    + '&hourly=temperature_2m,precipitation_probability,weather_code,is_day'
    + '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max'
    + '&timezone=auto&forecast_days=7';
}

const TIMEOUT_MS = 15_000;

export async function fetchForecast(city: City, fetchFn: typeof fetch = fetch): Promise<Forecast> {
  const res = await fetchFn(forecastUrl(city.lat, city.lon), { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`forecast http ${res.status}`);
  return parseForecast(await res.json(), Date.now());
}

export async function searchCities(query: string, lang: Lang, fetchFn: typeof fetch = fetch): Promise<City[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const res = await fetchFn(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=8&language=${lang}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`search http ${res.status}`);
  const data = await res.json();
  return (data.results ?? []).map((r: any): City => ({
    name: r.name, region: r.admin1 ?? '', country: r.country ?? '', lat: r.latitude, lon: r.longitude,
  }));
}
