import { afterEach, describe, expect, it } from 'vitest';
import { setLang } from '../i18n';
import { tempLabel, rainLabel, hourLabel, weekdayLabel, relativeUpdated } from './format';

describe('format', () => {
  afterEach(() => setLang('pt'));

  it('english labels', () => {
    setLang('en');
    const now = 1e12, s = 1000, h = 3600 * s;
    expect(weekdayLabel('2026-12-23')).toBe('Wed');
    expect(relativeUpdated(now - 30 * s, now)).toBe('updated just now');
    expect(relativeUpdated(now - 2 * h, now)).toBe('updated 2 h ago');
    expect(relativeUpdated(now - 26 * h, now)).toBe('updated 1 day ago');
  });
  it('tempLabel', () => {
    expect(tempLabel(24.6)).toBe('25°');
    expect(tempLabel(-0.2)).toBe('0°');
  });
  it('rainLabel', () => {
    expect(rainLabel(null)).toBe('--');
    expect(rainLabel(70)).toBe('70%');
  });
  it('hourLabel', () => expect(hourLabel('2026-12-22T15:00')).toBe('15h'));
  it('weekdayLabel', () => {
    expect(weekdayLabel('2026-12-23')).toBe('Qua');
    expect(weekdayLabel('2026-12-27')).toBe('Dom');
  });
  it('relativeUpdated', () => {
    const now = 1e12, s = 1000, m = 60 * s, h = 60 * m, d = 24 * h;
    expect(relativeUpdated(now - 30 * s, now)).toBe('atualizado agora');
    expect(relativeUpdated(now - 5 * m, now)).toBe('atualizado há 5 min');
    expect(relativeUpdated(now - 2 * h, now)).toBe('atualizado há 2 h');
    expect(relativeUpdated(now - d, now)).toBe('atualizado há 1 dia');
    expect(relativeUpdated(now - 3 * d, now)).toBe('atualizado há 3 dias');
  });
});
