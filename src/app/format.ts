const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export function tempLabel(n: number): string {
  return `${Math.round(n) || 0}°`; // || 0 turns -0 into 0
}

export const rainLabel = (n: number | null): string => (n === null ? '--' : `${n}%`);

export const hourLabel = (iso: string): string => `${iso.slice(11, 13)}h`;

export function weekdayLabel(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return WEEKDAYS[new Date(y, m - 1, d).getDay()];
}

export function relativeUpdated(fetchedAt: number, now: number): string {
  const s = Math.floor((now - fetchedAt) / 1000);
  if (s < 60) return 'atualizado agora';
  const min = Math.floor(s / 60);
  if (min < 60) return `atualizado há ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `atualizado há ${h} h`;
  const days = Math.floor(h / 24);
  return `atualizado há ${days} ${days === 1 ? 'dia' : 'dias'}`;
}
