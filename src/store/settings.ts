import type { City } from '../weather/types';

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
