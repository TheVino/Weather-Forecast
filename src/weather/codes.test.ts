import { afterEach, describe, expect, it } from 'vitest';
import { setLang } from '../i18n';
import { describe as describeCode, iconFor, moodFor } from './codes';

describe('moodFor', () => {
  it.each([
    [0, true, 'sol'], [1, false, 'noite'], [3, true, 'nublado'], [45, false, 'noite'],
    [61, false, 'chuva'], [81, true, 'chuva'], [95, true, 'chuva'],
    [73, true, 'nublado'], [999, true, 'nublado'],
  ] as const)('code %i day=%s -> %s', (code, isDay, mood) => {
    expect(moodFor(code, isDay)).toBe(mood);
  });
});

describe('iconFor', () => {
  it.each([
    [0, false, 'clear-night'], [2, true, 'partly-day'], [3, true, 'cloudy'], [48, true, 'fog'],
    [53, true, 'drizzle'], [63, true, 'rain'], [82, true, 'rain'], [96, true, 'storm'],
    [75, true, 'snow'], [999, true, 'cloudy'],
  ] as const)('code %i day=%s -> %s', (code, isDay, icon) => {
    expect(iconFor(code, isDay)).toBe(icon);
  });
});

describe('describe', () => {
  afterEach(() => setLang('pt'));

  it('describe in english', () => {
    setLang('en');
    expect(describeCode(0)).toBe('Clear sky');
    expect(describeCode(81)).toBe('Rain showers');
  });

  it.each([[0, 'Céu limpo'], [3, 'Nublado'], [61, 'Chuva'], [95, 'Trovoadas'], [999, 'Nublado']])(
    'code %i -> %s', (code, text) => {
      expect(describeCode(code)).toBe(text);
    });
});
