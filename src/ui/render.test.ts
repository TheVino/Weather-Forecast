import { afterEach, describe, it, expect } from 'vitest';
import { setLang } from '../i18n';
import { renderWidget } from './render';
import type { City, Forecast } from '../weather/types';

const NOW = Date.UTC(2026, 11, 23, 12, 0, 0);
const city: City = { name: 'Rio de Janeiro', region: 'RJ', country: 'BR', lat: 0, lon: 0 };

function fixture(): Forecast {
  return {
    fetchedAt: NOW - 5 * 60_000,
    current: { time: '2026-12-23T12:00', temp: 25.4, feelsLike: 27, humidity: 82, wind: 18, code: 3, isDay: true },
    today: { max: 30, min: 22, rainChance: 70 },
    hours: Array.from({ length: 8 }, (_, i) => ({
      time: `2026-12-23T${String(9 + i * 2).padStart(2, '0')}:00`,
      temp: 24 + i, rainChance: i === 0 ? null : 10 * i, code: 3, isDay: true,
    })),
    days: Array.from({ length: 6 }, (_, i) => ({
      date: `2026-12-${23 + i}`, max: 30, min: 22, rainChance: 20, code: 61,
    })),
  };
}

const render = (view: Partial<Parameters<typeof renderWidget>[1]> = {}) => {
  const root = document.createElement('div');
  renderWidget(root, { city, forecast: fixture(), stale: false, now: NOW, ...view });
  return root;
};

describe('renderWidget', () => {
  afterEach(() => setLang('pt'));

  it('renders in english, including empty and offline messages', () => {
    setLang('en');
    const text = render().textContent!.replace(/\u00a0/g, ' '); // meta() joins words with NBSP
    expect(text).toContain('Feels like 27°');
    expect(text).toContain('High 30° Low 22°');
    expect(render({ city: null }).textContent).toBe('Choose a city from the tray icon');
    expect(render({ forecast: null }).textContent).toBe('No connection. Retrying...');
  });

  it('renders 8 hour slots and 6 days', () => {
    const root = render();
    expect(root.querySelectorAll('.hour')).toHaveLength(8);
    expect(root.querySelectorAll('.day')).toHaveLength(6);
    expect(root.querySelector('.day')!.textContent).toContain('Qua');
  });

  it('next days show the rain chance, null as --', () => {
    const f = fixture();
    f.days[0] = { ...f.days[0], rainChance: 40 };
    f.days[1] = { ...f.days[1], rainChance: null };
    const days = render({ forecast: f }).querySelectorAll('.day');
    expect(days[0].querySelector('.wf-dr')!.textContent).toBe('40%');
    expect(days[1].querySelector('.wf-dr')!.textContent).toBe('--');
  });

  it('null rain renders --', () => {
    expect(render().querySelector('.hour')!.textContent).toContain('--');
  });

  it('renders city name as text', () => {
    const name = '<img src=x onerror=alert(1)>';
    const root = render({ city: { ...city, name } });
    expect(root.querySelector('img')).toBeNull();
    expect(root.textContent).toContain(name);
  });

  it('no city', () => {
    expect(render({ city: null, forecast: null }).textContent).toContain('Escolha uma cidade no ícone da bandeja');
  });

  it('no forecast yet', () => {
    expect(render({ forecast: null }).textContent).toContain('Sem conexão. Tentando de novo...');
  });

  it('meta lines wrap only at the separators', () => {
    for (const m of render().querySelectorAll('.wf-meta')) {
      for (const part of m.textContent!.split(' · ')) expect(part).not.toContain(' ');
    }
  });

  it('shows updated label', () => {
    expect(render().textContent).toContain('atualizado há 5 min');
  });
});
