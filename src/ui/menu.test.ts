// src/ui/menu.test.ts
import { describe, it, expect, vi, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { openMenu, placeMenu, type MenuActions } from './menu';
import { setLang } from '../i18n';

const actions = (): MenuActions => ({ refresh: vi.fn(), city: vi.fn(), lock: vi.fn(), autostart: vi.fn(), lang: vi.fn(), theme: vi.fn(), quit: vi.fn() });
const state = { locked: true, autostart: false, lang: 'pt' as const, theme: 'dark' as const };
afterEach(() => { document.body.replaceChildren(); setLang('pt'); });

describe('placeMenu', () => {
  it('stays inside the window', () => {
    expect(placeMenu(10, 10, 200, 250, 360, 330)).toEqual({ left: 10, top: 10 });
    const p = placeMenu(350, 320, 200, 250, 360, 330);
    expect(p.left + 200).toBeLessThanOrEqual(356);
    expect(p.top + 250).toBeLessThanOrEqual(326);
    expect(p.left).toBeGreaterThanOrEqual(4);
    expect(p.top).toBeGreaterThanOrEqual(4);
  });
});

describe('openMenu', () => {
  it('shows current state and runs actions', () => {
    const a = actions();
    openMenu(document.body, 5, 5, state, a);
    const btn = (text: string) => [...document.querySelectorAll('button')].find(b => b.textContent === text)!;
    expect(btn('Travar posição').getAttribute('aria-checked')).toBe('true');
    expect(btn('Iniciar com o Windows').getAttribute('aria-checked')).toBe('false');
    expect(btn('Escuro').getAttribute('aria-checked')).toBe('true');
    btn('English').click();
    expect(a.lang).toHaveBeenCalledWith('en');
    expect(document.querySelector('[role="menu"]')).toBeNull(); // closed after an action
  });
  it('lock toggles to the opposite value', () => {
    const a = actions();
    openMenu(document.body, 5, 5, state, a);
    [...document.querySelectorAll('button')].find(b => b.textContent === 'Travar posição')!.click();
    expect(a.lock).toHaveBeenCalledWith(false);
  });
  it('closes on Esc and on outside pointerdown', () => {
    openMenu(document.body, 5, 5, state, actions());
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(document.querySelector('[role="menu"]')).toBeNull();
    openMenu(document.body, 5, 5, state, actions());
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(document.querySelector('[role="menu"]')).toBeNull();
  });
  it('english labels, and nothing loops in the css', () => {
    setLang('en');
    openMenu(document.body, 5, 5, state, actions());
    expect(document.body.textContent).toContain('Start with Windows');
    expect(readFileSync('src/ui/menu.css', 'utf8')).not.toContain('infinite');
  });
});
