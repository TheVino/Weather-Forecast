import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { applyTheme } from './theme';

describe('theme', () => {
  it('sets or clears data-theme', () => {
    applyTheme('dark'); expect(document.documentElement.dataset.theme).toBe('dark');
    applyTheme('light'); expect(document.documentElement.dataset.theme).toBe('light');
    applyTheme('system'); expect(document.documentElement.hasAttribute('data-theme')).toBe(false);
  });
  it('one palette with light-dark(), side picked by color-scheme, nothing loops', () => {
    const css = readFileSync('src/ui/theme.css', 'utf8');
    expect(css).toMatch(/:root \{\s*color-scheme: light dark;/);
    expect(css).toContain(":root[data-theme='light'] { color-scheme: light; }");
    expect(css).toContain(":root[data-theme='dark'] { color-scheme: dark; }");
    expect(css).toContain('light-dark(');
    expect(css).not.toContain('prefers-color-scheme');
    expect(css).not.toContain('infinite');
    for (const name of ['--text', '--panel-from', '--menu-bg'])
      expect(css.split(`${name}:`)).toHaveLength(2);
  });
});
