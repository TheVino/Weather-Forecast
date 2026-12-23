import type { IconId } from '../weather/types';

const SUN = (cx: number, cy: number, r: number) =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#fcd34d"/><circle cx="${cx}" cy="${cy}" r="${r - 2.5}" fill="#fde68a"/>`;
const RAYS = `<g stroke="#fbbf24" stroke-width="1.8" stroke-linecap="round"><path d="M16 2.5v3M16 26.5v3M2.5 16h3M26.5 16h3M6.5 6.5l2 2M23.5 23.5l2 2M25.5 6.5l-2 2M8.5 23.5l-2 2"/></g>`;
const MOON = (x: number, y: number) =>
  `<path d="M${x + 8} ${y}a8.5 8.5 0 1 0 8.5 11.5a7 7 0 0 1-8.5-11.5z" fill="#c3cbf7"/><path d="M${x + 5} ${y + 3}a6 6 0 0 0 5 8" stroke="#e0e5ff" stroke-width="1.4" fill="none" stroke-linecap="round"/>`;
const cloud = (dy = 0, fill = '#eef2f7', edge = '#c4cfdc') =>
  `<path d="M9 ${24 + dy}a5 5 0 0 1-.6-9.9a7 7 0 0 1 13.5-1.3a5.6 5.6 0 0 1 .6 11.2z" fill="${fill}" stroke="${edge}" stroke-width="1" stroke-linejoin="round"/>`;
const DARK = ['#cbd5e1', '#8a9bb0'] as const;
const drops = (n: number) =>
  Array.from({ length: n }, (_, i) => `<path d="M${11 + i * 5} 25.5l-1.2 3" stroke="#7aa7d9" stroke-width="1.8" stroke-linecap="round"/>`).join('');

const BODY: Record<IconId, string> = {
  'clear-day': RAYS + SUN(16, 16, 7.5),
  'clear-night': MOON(7, 5) + `<circle cx="25" cy="7" r="1" fill="#e0e5ff"/><circle cx="21" cy="3.5" r=".7" fill="#e0e5ff"/>`,
  'partly-day': `<g transform="translate(-3 -4) scale(.8)">${RAYS}${SUN(16, 16, 7.5)}</g>` + cloud(1),
  'partly-night': `<g transform="translate(-3 -5) scale(.8)">${MOON(7, 5)}</g>` + cloud(1),
  cloudy: cloud(-1, ...DARK),
  fog: cloud(-3) + `<g stroke="#b6c2d1" stroke-width="2" stroke-linecap="round"><path d="M7 24h18M10 28h14"/></g>`,
  drizzle: cloud(-2, ...DARK) + drops(2),
  rain: cloud(-3, ...DARK) + drops(3),
  storm: cloud(-3, ...DARK) + `<path d="M17 20l-4 5h3.5l-1.5 5 5-6.5h-3.5z" fill="#fbbf24"/>`,
  snow: cloud(-3, ...DARK) + `<g fill="#fff" stroke="#b6c9e0" stroke-width=".8"><circle cx="11" cy="26" r="1.5"/><circle cx="16" cy="28.5" r="1.5"/><circle cx="21" cy="26" r="1.5"/></g>`,
};

/** Constant, trusted SVG markup (safe for innerHTML). */
export const iconSvg = (id: IconId): string =>
  `<svg viewBox="0 0 32 32" aria-hidden="true">${BODY[id]}</svg>`;
