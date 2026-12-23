import type { Forecast } from './types';

const bad = () => new Error('invalid forecast');

export function parseForecast(raw: unknown, fetchedAt: number): Forecast {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const r = raw as any;
  const c = r?.current;
  const h = r?.hourly;
  const d = r?.daily;
  const isNum = (v: unknown) => typeof v === 'number';
  const arrays = (o: any, keys: string[]) => !!o && keys.every((k) => Array.isArray(o[k]));
  if (
    !c || typeof c.time !== 'string'
    || !['temperature_2m', 'apparent_temperature', 'relative_humidity_2m', 'wind_speed_10m', 'weather_code', 'is_day'].every((k) => isNum(c[k]))
    || !arrays(h, ['time', 'temperature_2m', 'precipitation_probability', 'weather_code', 'is_day'])
    || !arrays(d, ['time', 'weather_code', 'temperature_2m_max', 'temperature_2m_min', 'precipitation_probability_max'])
    || !isNum(d.temperature_2m_max[0]) || !isNum(d.temperature_2m_min[0])
  ) throw bad();

  const idx = (h.time as string[]).indexOf(String(c.time).slice(0, 13) + ':00');
  if (idx < 0) throw bad();

  const hours = [];
  for (let i = idx + 1; i < h.time.length && hours.length < 8; i += 2) {
    if (!isNum(h.temperature_2m[i]) || !isNum(h.weather_code[i])) continue;
    hours.push({
      time: h.time[i],
      temp: h.temperature_2m[i],
      rainChance: h.precipitation_probability[i] ?? null,
      code: h.weather_code[i],
      isDay: h.is_day[i] === 1,
    });
  }

  const days = [];
  for (let i = 1; i < Math.min(d.time.length, 7); i++) {
    if (!isNum(d.temperature_2m_max[i]) || !isNum(d.temperature_2m_min[i]) || !isNum(d.weather_code[i])) continue;
    days.push({
      date: d.time[i],
      max: d.temperature_2m_max[i],
      min: d.temperature_2m_min[i],
      rainChance: d.precipitation_probability_max[i] ?? null,
      code: d.weather_code[i],
    });
  }

  return {
    fetchedAt,
    current: {
      time: c.time,
      temp: c.temperature_2m,
      feelsLike: c.apparent_temperature,
      humidity: c.relative_humidity_2m,
      wind: c.wind_speed_10m,
      code: c.weather_code,
      isDay: c.is_day === 1,
    },
    today: { max: d.temperature_2m_max[0], min: d.temperature_2m_min[0], rainChance: d.precipitation_probability_max[0] ?? null },
    hours,
    days,
  };
}
