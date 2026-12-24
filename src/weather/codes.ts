import { t } from '../i18n';
import type { IconId, Mood } from './types';

const between = (n: number, a: number, b: number) => n >= a && n <= b;

export function moodFor(code: number, isDay: boolean): Mood {
  if (between(code, 51, 67) || between(code, 80, 82) || between(code, 95, 99)) return 'chuva';
  if (!isDay && !between(code, 71, 77) && !between(code, 85, 86)) return 'noite';
  return code === 0 || code === 1 ? 'sol' : 'nublado';
}

export function iconFor(code: number, isDay: boolean): IconId {
  if (code === 0) return isDay ? 'clear-day' : 'clear-night';
  if (code === 1 || code === 2) return isDay ? 'partly-day' : 'partly-night';
  if (code === 45 || code === 48) return 'fog';
  if (between(code, 51, 57)) return 'drizzle';
  if (between(code, 61, 67) || between(code, 80, 82)) return 'rain';
  if (between(code, 95, 99)) return 'storm';
  if (between(code, 71, 77) || between(code, 85, 86)) return 'snow';
  return 'cloudy';
}

export function describe(code: number): string {
  if (code === 0) return t('wxClear');
  if (code === 1) return t('wxFew');
  if (code === 2) return t('wxPartly');
  if (code === 45 || code === 48) return t('wxFog');
  if (between(code, 51, 57)) return t('wxDrizzle');
  if (between(code, 61, 65)) return t('wxRain');
  if (code === 66 || code === 67) return t('wxFreezing');
  if (between(code, 80, 82)) return t('wxShowers');
  if (code === 95) return t('wxStorm');
  if (between(code, 96, 99)) return t('wxHail');
  if (between(code, 71, 77) || between(code, 85, 86)) return t('wxSnow');
  return t('wxCloudy');
}
