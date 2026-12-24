import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { applyTheme } from './theme';

describe('theme', () => {
  it('sets or clears data-theme', () => {
    applyTheme('dark'); expect(document.documentElement.dataset.theme).toBe('dark');
    applyTheme('light'); expect(document.documentElement.dataset.theme).toBe('light');
    applyTheme('system'); expect(document.documentElement.hasAttribute('data-theme')).toBe(false);
  });
  it('dark palette exists for both the attribute and the system preference, nothing loops', () => {
    const css = readFileSync('src/ui/theme.css', 'utf8');
    expect(css).toContain(":root[data-theme='dark']");
    expect(css).toContain('prefers-color-scheme: dark');
    expect(css).not.toContain('infinite');
  });
});
