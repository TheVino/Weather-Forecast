import { describe, it, expect, beforeEach } from 'vitest';
import { defaultLang, loadLang, saveLang, loadTheme, saveTheme } from './settings';

beforeEach(() => localStorage.clear());

describe('preferences', () => {
  it('default language from the browser language', () => {
    expect(defaultLang('pt-BR')).toBe('pt');
    expect(defaultLang('PT')).toBe('pt');
    expect(defaultLang('en-US')).toBe('en');
    expect(defaultLang('es-ES')).toBe('en');
  });
  it('round-trips and falls back on unknown values', () => {
    saveLang('en'); expect(loadLang()).toBe('en');
    saveLang('pt'); expect(loadLang()).toBe('pt');
    localStorage.setItem('wf.lang', '"fr"'); expect(loadLang()).toBe(defaultLang(navigator.language));
    expect(loadTheme()).toBe('system');
    saveTheme('dark'); expect(loadTheme()).toBe('dark');
    localStorage.setItem('wf.theme', '{'); expect(loadTheme()).toBe('system');
  });
});
