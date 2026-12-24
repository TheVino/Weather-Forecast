import { describe, it, expect, afterEach } from 'vitest';
import { t, setLang, getLang, weekdays, TABLES } from './i18n';

afterEach(() => setLang('pt'));

describe('i18n', () => {
  it('both tables have the same keys and no empty value', () => {
    expect(Object.keys(TABLES.en).sort()).toEqual(Object.keys(TABLES.pt).sort());
    for (const tbl of Object.values(TABLES)) for (const v of Object.values(tbl)) expect(v.trim()).not.toBe('');
  });
  it('interpolates and switches language', () => {
    expect(t('updMin', { n: 5 })).toBe('atualizado há 5 min');
    setLang('en');
    expect(getLang()).toBe('en');
    expect(t('updMin', { n: 5 })).toBe('updated 5 min ago');
    expect(t('setCurrent', { name: 'Lisboa' })).toBe('Current city: Lisboa');
  });
  it('weekdays follow the language', () => {
    expect(weekdays()[0]).toBe('Dom');
    setLang('en');
    expect(weekdays()).toEqual(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
  });
});
