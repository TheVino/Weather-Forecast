import type { Lang } from '../i18n';
import type { City } from '../weather/types';

export type Theme = 'system' | 'light' | 'dark';

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? null : (JSON.parse(raw) as T);
  } catch {
    return null;
  }
}

export const loadCity = (): City | null => read<City>('wf.city');
export const saveCity = (c: City): void => localStorage.setItem('wf.city', JSON.stringify(c));
export const loadLock = (): boolean => read<boolean>('wf.lock') === true;
export const saveLock = (v: boolean): void => localStorage.setItem('wf.lock', JSON.stringify(v));

export const defaultLang = (navLang: string = navigator.language): Lang =>
  navLang.toLowerCase().startsWith('pt') ? 'pt' : 'en';
export const loadLang = (): Lang => {
  const v = read<Lang>('wf.lang');
  return v === 'pt' || v === 'en' ? v : defaultLang();
};
export const saveLang = (l: Lang): void => localStorage.setItem('wf.lang', JSON.stringify(l));
export const loadTheme = (): Theme => {
  const v = read<Theme>('wf.theme');
  return v === 'light' || v === 'dark' ? v : 'system';
};
export const saveTheme = (t: Theme): void => localStorage.setItem('wf.theme', JSON.stringify(t));
