import './menu.css';
import { t, type Lang } from '../i18n';
import type { Theme } from '../store/settings';

export interface MenuState { locked: boolean; autostart: boolean; lang: Lang; theme: Theme }
export interface MenuActions {
  refresh(): void; city(): void; lock(next: boolean): void; autostart(next: boolean): void;
  lang(l: Lang): void; theme(t: Theme): void; quit(): void;
}

const MARGIN = 4;

export function placeMenu(x: number, y: number, w: number, h: number, vw: number, vh: number): { left: number; top: number } {
  const axis = (at: number, size: number, view: number): number => {
    const max = view - MARGIN - size;
    return Math.max(MARGIN, Math.min(at > max ? at - size : at, max));
  };
  return { left: axis(x, w, vw), top: axis(y, h, vh) };
}

let current: (() => void) | null = null;

export function openMenu(host: HTMLElement, x: number, y: number, state: MenuState, actions: MenuActions): () => void {
  current?.();

  const menu = document.createElement('div');
  menu.className = 'wf-menu';
  menu.setAttribute('role', 'menu');

  const item = (parent: HTMLElement, text: string, run: () => void, role = 'menuitem', checked?: boolean): void => {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', role);
    if (checked !== undefined) b.setAttribute('aria-checked', String(checked));
    b.textContent = text;
    b.addEventListener('click', () => { close(); run(); });
    parent.appendChild(b);
  };
  const choices = <T extends string>(label: string, options: [T, string][], value: T, pick: (v: T) => void): void => {
    const row = document.createElement('div');
    row.className = 'wf-menu-row';
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', label);
    const name = document.createElement('span');
    name.textContent = label;
    row.appendChild(name);
    for (const [v, text] of options) item(row, text, () => pick(v), 'menuitemradio', v === value);
    menu.appendChild(row);
  };

  item(menu, t('menuRefresh'), () => actions.refresh());
  item(menu, t('menuCity'), () => actions.city());
  item(menu, t('menuLock'), () => actions.lock(!state.locked), 'menuitemcheckbox', state.locked);
  item(menu, t('menuAutostart'), () => actions.autostart(!state.autostart), 'menuitemcheckbox', state.autostart);
  choices<Lang>(t('menuLang'), [['pt', 'Português'], ['en', 'English']], state.lang, l => actions.lang(l));
  choices<Theme>(t('menuTheme'), [['system', t('themeSystem')], ['light', t('themeLight')], ['dark', t('themeDark')]],
    state.theme, v => actions.theme(v));
  menu.appendChild(document.createElement('hr'));
  item(menu, t('menuQuit'), () => actions.quit());

  const onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') return close();
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const all = [...menu.querySelectorAll('button')];
    const i = all.indexOf(document.activeElement as HTMLButtonElement);
    all[i < 0 ? 0 : (i + step + all.length) % all.length].focus();
  };
  const onDown = (e: Event): void => { if (!menu.contains(e.target as Node)) close(); };
  function close(): void {
    menu.remove();
    document.removeEventListener('keydown', onKey);
    document.removeEventListener('pointerdown', onDown, true);
    window.removeEventListener('blur', close);
    if (current === close) current = null;
  }
  document.addEventListener('keydown', onKey);
  document.addEventListener('pointerdown', onDown, true);
  window.addEventListener('blur', close);
  current = close;

  host.appendChild(menu);
  const { left, top } = placeMenu(x, y, menu.offsetWidth, menu.offsetHeight, window.innerWidth, window.innerHeight);
  menu.style.left = `${left}px`;
  menu.style.top = `${top}px`;
  menu.querySelector('button')!.focus({ preventScroll: true });
  return close;
}
