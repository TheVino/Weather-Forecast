import type { City, Forecast } from '../weather/types';
import { describe, iconFor } from '../weather/codes';
import { hourLabel, rainLabel, relativeUpdated, tempLabel, weekdayLabel } from '../app/format';
import { iconSvg } from './icons';

export interface WidgetView { city: City | null; forecast: Forecast | null; stale: boolean; now: number }

function el(tag: string, cls: string, text?: string, parent?: Element): HTMLElement {
  const e = document.createElement(tag);
  e.className = cls;
  if (text !== undefined) e.textContent = text; // network data: textContent only
  parent?.appendChild(e);
  return e;
}

function icon(parent: Element, svg: string): void {
  const s = el('span', 'wf-icon', undefined, parent);
  s.innerHTML = svg; // trusted constant markup from icons.ts
}

// Non-breaking spaces inside each part: a narrow column wraps at " · ", never between "18" and "km/h".
const meta = (...parts: string[]) => parts.map(p => p.replace(/ /g, '\u00a0')).join(' · ');

function message(root: HTMLElement, text: string): void {
  el('div', 'wf-msg', text, root);
}

export function renderWidget(root: HTMLElement, { city, forecast: f, stale, now }: WidgetView): void {
  root.replaceChildren();
  if (!city) return message(root, 'Escolha uma cidade no ícone da bandeja');
  if (!f) return message(root, 'Sem conexão. Tentando de novo...');

  const c = f.current;
  const info = el('div', 'wf-info', undefined, root);
  el('div', 'wf-temp', tempLabel(c.temp), info);
  el('div', 'wf-desc', describe(c.code), info);
  el('div', 'wf-city', city.name, info);
  el('div', 'wf-meta', meta(`Sensação ${tempLabel(c.feelsLike)}`, `Umidade ${c.humidity}%`, `Vento ${Math.round(c.wind)} km/h`), info);
  el('div', 'wf-meta', meta(`Máx ${tempLabel(f.today.max)} Mín ${tempLabel(f.today.min)}`, `Chuva ${rainLabel(f.today.rainChance)}`), info);
  el('div', stale ? 'wf-upd wf-stale' : 'wf-upd', relativeUpdated(f.fetchedAt, now), info);

  const hours = el('div', 'wf-hours', undefined, root);
  for (const h of f.hours) {
    const d = el('div', 'hour', undefined, hours);
    el('span', 'wf-hl', hourLabel(h.time), d);
    icon(d, iconSvg(iconFor(h.code, h.isDay)));
    el('span', 'wf-ht', tempLabel(h.temp), d);
    el('span', 'wf-hr', rainLabel(h.rainChance), d);
  }

  const days = el('div', 'wf-days', undefined, root);
  for (const x of f.days) {
    const d = el('div', 'day', undefined, days);
    el('span', 'wf-dl', weekdayLabel(x.date), d);
    icon(d, iconSvg(iconFor(x.code, true)));
    el('span', 'wf-dt', `${tempLabel(x.max)}/${tempLabel(x.min)}`, d);
    el('span', 'wf-dr', rainLabel(x.rainChance), d);
  }
}
