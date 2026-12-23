import { describe, it, expect } from 'vitest';
import { parseForecast } from './parse';

const pad = (n: number) => String(n).padStart(2, '0');

function makeRaw({ currentTime, start, hours }: { currentTime: string; start: string; hours: number }) {
  const [d, h] = [start.slice(0, 10), Number(start.slice(11, 13))];
  const base = Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10), h);
  const time = Array.from({ length: hours }, (_, i) => {
    const t = new Date(base + i * 3600000);
    return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}T${pad(t.getUTCHours())}:00`;
  });
  const seq = (f: (i: number) => number) => Array.from({ length: hours }, (_, i) => f(i));
  return {
    current: { time: currentTime, temperature_2m: 25, apparent_temperature: 27, relative_humidity_2m: 60, weather_code: 1, is_day: 1, wind_speed_10m: 12 },
    hourly: {
      time,
      temperature_2m: seq((i) => 20 + i),
      precipitation_probability: seq((i) => i * 5) as (number | null)[],
      weather_code: seq(() => 2),
      is_day: seq(() => 1),
    },
    daily: {
      time: Array.from({ length: 7 }, (_, i) => `2026-12-${pad(22 + i)}`),
      weather_code: [0, 1, 2, 3, 61, 80, 95],
      temperature_2m_max: [30, 31, 32, 33, 34, 35, 36],
      temperature_2m_min: [20, 21, 22, 23, 24, 25, 26],
      precipitation_probability_max: [10, 20, 30, 40, 50, 60, 70],
    },
  };
}

describe('parseForecast', () => {
  it('hours start after current hour, 2 h apart, max 8', () => {
    const f = parseForecast(makeRaw({ currentTime: '2026-12-22T14:45', start: '2026-12-22T00:00', hours: 48 }), 1);
    expect(f.hours.length).toBe(8);
    expect(f.hours.slice(0, 3).map((h) => h.time)).toEqual(['2026-12-22T15:00', '2026-12-22T17:00', '2026-12-22T19:00']);
    expect(f.fetchedAt).toBe(1);
    expect(f.current.isDay).toBe(true);
  });

  it('hours cross midnight', () => {
    const f = parseForecast(makeRaw({ currentTime: '2026-12-22T23:30', start: '2026-12-22T00:00', hours: 48 }), 0);
    expect(f.hours[0].time).toBe('2026-12-23T00:00');
    f.hours.forEach((h) => expect(typeof h.temp).toBe('number'));
  });

  it('fewer hours at the end of data', () => {
    // current hour index 10, 16 entries -> 5 remain after it
    const f = parseForecast(makeRaw({ currentTime: '2026-12-22T10:10', start: '2026-12-22T00:00', hours: 16 }), 0);
    expect(f.hours.length).toBe(3);
    f.hours.forEach((h) => Object.values(h).forEach((v) => expect(v).not.toBeUndefined()));
  });

  it('null rain chance kept as null', () => {
    const raw = makeRaw({ currentTime: '2026-12-22T14:45', start: '2026-12-22T00:00', hours: 48 });
    raw.hourly.precipitation_probability[15] = null;
    expect(parseForecast(raw, 0).hours[0].rainChance).toBeNull();
  });

  it('today and days', () => {
    const f = parseForecast(makeRaw({ currentTime: '2026-12-22T14:45', start: '2026-12-22T00:00', hours: 48 }), 0);
    expect(f.today).toEqual({ max: 30, min: 20, rainChance: 10 });
    expect(f.days.length).toBe(6);
    expect(f.days[0]).toEqual({ date: '2026-12-23', max: 31, min: 21, rainChance: 20, code: 1 });
  });

  it('throws on missing hourly', () => {
    const { hourly: _h, ...rest } = makeRaw({ currentTime: '2026-12-22T14:45', start: '2026-12-22T00:00', hours: 48 });
    expect(() => parseForecast(rest, 0)).toThrow('invalid forecast');
  });

  const base = () => makeRaw({ currentTime: '2026-12-22T14:45', start: '2026-12-22T00:00', hours: 48 });

  it('throws invalid forecast when an hourly array is missing', () => {
    const raw = base() as any;
    delete raw.hourly.weather_code;
    expect(() => parseForecast(raw, 0)).toThrow('invalid forecast');
  });

  it('skips hour slot with null temperature', () => {
    const raw = base() as any;
    raw.hourly.temperature_2m[17] = null;
    const f = parseForecast(raw, 0);
    expect(f.hours.map((h) => h.time)).not.toContain('2026-12-22T17:00');
    expect(f.hours.map((h) => h.time)).toContain('2026-12-22T15:00');
    expect(f.hours.length).toBe(8);
    f.hours.forEach((h) => expect(typeof h.temp).toBe('number'));
  });

  it('skips day with null max', () => {
    const raw = base() as any;
    raw.daily.temperature_2m_max[2] = null;
    const f = parseForecast(raw, 0);
    expect(f.days.length).toBe(5);
    expect(f.days.map((d) => d.date)).not.toContain('2026-12-24');
  });

  it('throws on null current temperature', () => {
    const raw = base() as any;
    raw.current.temperature_2m = null;
    expect(() => parseForecast(raw, 0)).toThrow('invalid forecast');
  });
});
